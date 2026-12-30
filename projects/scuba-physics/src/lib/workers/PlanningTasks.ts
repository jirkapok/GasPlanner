import { BuhlmannAlgorithm } from '../algorithm/BuhlmannAlgorithm';
import { AlgorithmParams, RestingParameters, SurfaceIntervalParameters } from '../algorithm/BuhlmannAlgorithmParameters';
import { Options } from '../algorithm/Options';
import { EventOptions, ProfileEvents } from '../algorithm/ProfileEvents';
import { ProfileTissues } from '../algorithm/ProfileTissues';
import { CnsCalculator } from '../calculators/cnsCalculator';
import { CnsDailyCalculator } from '../calculators/cnsDailyCalculator';
import { OtuCalculator } from '../calculators/OtuCalculator';
import { BreathingModel } from '../ccr/BreathingModel';
import { BreathingModelFactory } from '../ccr/BreathingModelFactory';
import { Consumption } from '../consumption/consumption';
import { ConsumptionByGas } from '../consumption/consumptionByGas';
import { ConsumptionOptions } from '../consumption/consumptionCommon';
import { Diver } from '../consumption/Diver';
import { Tank, Tanks } from '../consumption/Tanks';
import { AverageDepth } from '../depths/AverageDepth';
import { PlanFactory } from '../depths/PlanFactory';
import { Segment, Segments } from '../depths/Segments';
import { DensityAtDepth } from '../gases/GasDensity';
import { DepthConverter, DepthConverterFactory } from '../physics/depth-converter';
import { Time } from '../physics/Time';
import { DtoSerialization } from './DtoSerialization';
import {
    ConsumptionRequestDto, ConsumptionResultDto, DiveInfoRequestDto, DiveInfoResultDto, PlanRequestDto,
    ProfileRequestDto, ProfileResultDto, RestIntervalRequestDto, RestIntervalResultDto, SegmentDto
} from './serialization.model';

/** Planning pipeline run by the background workers of the application and by the MCP server */
export class PlanningTasks {
    /** 1. Calculate profile */
    public static calculateDecompression(task: ProfileRequestDto): ProfileResultDto {
        const tanks = DtoSerialization.toTanks(task.tanks);
        const parameters = this.profileParametersFromTask(task, tanks, task.plan);
        const algorithm = new BuhlmannAlgorithm();
        const profile = algorithm.decompression(parameters);
        const profileDto = DtoSerialization.fromProfile(profile);

        return {
            diveId: task.diveId,
            profile: profileDto
        };
    }

    /** Definition of the whole dive planned by the user */
    public static diveParameters(task: PlanRequestDto): AlgorithmParams {
        const tanks = DtoSerialization.toTanks(task.tanks);
        return this.profileParametersFromTask(task, tanks, task.plan);
    }

    /** Tissues over pressures while resting on the surface after the dive, used only by the heatmap */
    public static restIntervalTissues(task: RestIntervalRequestDto): RestIntervalResultDto {
        const tissues = DtoSerialization.toTissues(task.tissues);
        const parameters = new SurfaceIntervalParameters(tissues, task.altitude, task.restInterval);
        const statistics = new BuhlmannAlgorithm().applySurfaceIntervalStatistics(parameters);
        return {
            tissueOverPressures: statistics.tissueOverPressures
        };
    }

    /** 2.A calculate dive results */
    public static diveInfo(task: DiveInfoRequestDto): DiveInfoResultDto {
        const tanks = DtoSerialization.toTanks(task.tanks);
        // we need to use already calculated profile, since segments were merged and ceilings don't have to fit.
        const parameters = this.profileParametersFromTask(task, tanks, task.calculatedProfile);

        const algorithm = new BuhlmannAlgorithm();
        // Theoretically cant fail, since the profile was already calculated without an issue.
        const statistics = algorithm.decompressionStatistics(parameters);

        // we can't speedup the prediction from already obtained profile,
        // since it may happen, the deco starts during ascent.
        // we cant use the maxDepth, because its purpose is only for single level dives
        const ndlParameters = this.profileParametersFromTask(task, tanks, task.plan);
        const noDecoLimit = algorithm.noDecoLimit(ndlParameters);

        const depthConverter = new DepthConverterFactory(task.options).create();
        const breathing = PlanningTasks.breathingFor(task, parameters.options, tanks, depthConverter);
        const startAscentIndex = parameters.segments.startAscentIndex;
        const originalProfile = DtoSerialization.toSegments(task.calculatedProfile, tanks);
        const otu = new OtuCalculator(depthConverter, breathing).calculateForProfile(originalProfile, startAscentIndex);
        const cnsLimits = parameters.options.cnsLimits;
        const cns = new CnsCalculator(depthConverter, breathing, cnsLimits)
            .calculateForRepetitiveDive(originalProfile, task.previousCns, task.surfaceInterval, startAscentIndex);
        const dailyCnsCalculator = new CnsDailyCalculator(depthConverter, breathing, cnsLimits);
        const diveExposures = dailyCnsCalculator.exposuresForProfile(originalProfile, startAscentIndex);
        const cnsExposures = CnsDailyCalculator.appendDive(task.previousCnsExposures, task.surfaceInterval, diveExposures);
        const density = new DensityAtDepth(depthConverter, breathing).forProfile(originalProfile, startAscentIndex);
        const averageDepths = new AverageDepth();
        averageDepths.forProfile(originalProfile);
        const averageDepth = averageDepths.average;

        const eventOptions: EventOptions = {
            maxDensity: task.eventOptions.maxDensity,
            startAscentIndex: startAscentIndex,
            profile: originalProfile,
            ceilings: statistics.ceilings,
            profileOptions: parameters.options,
            breathing: breathing
        };
        const events = ProfileEvents.fromProfile(eventOptions);
        const eventsDto = DtoSerialization.fromEvents(events.items);

        const profileTissues = new ProfileTissues();
        const lastTissues = DtoSerialization.toTissues(task.calculatedTissues);
        const surfaceGradient = profileTissues.surfaceGradient(lastTissues, depthConverter.surfacePressure);
        const offgasingStartRuntime = profileTissues.offgasingStart(statistics.tissues);
        const offgasingStartDepth = Segments.depthAt(originalProfile, offgasingStartRuntime);

        return {
            diveId: task.diveId,
            noDeco: noDecoLimit,
            otu: otu,
            cns: cns,
            dailyCns: CnsDailyCalculator.total(cnsExposures),
            cnsExposures: cnsExposures,
            density: DtoSerialization.fromDensity(density),
            averageDepth: averageDepth,
            events: eventsDto,
            surfaceGradient: surfaceGradient,
            offgasingStartTime: offgasingStartRuntime,
            offgasingStartDepth: offgasingStartDepth,
            ceilings: statistics.ceilings,
            tissues: DtoSerialization.packTissuesHistory(statistics.tissues),
            tissueOverPressures: statistics.tissueOverPressures
        };
    }

    /** 2.B calculate consumption only as the most time consuming operation */
    public static calculateConsumption(task: ConsumptionRequestDto): ConsumptionResultDto {
        const depthConverter = new DepthConverterFactory(task.options).create();

        // deserialize
        const tanks = DtoSerialization.toTanks(task.tanks);
        const originProfile = DtoSerialization.toSegments(task.profile, tanks);
        const segments = DtoSerialization.toSegments(task.plan, tanks);

        // diver ppO2 is irrelevant for consumption calculation
        const diverDto = task.consumptionOptions.diver;
        const diver = new Diver(diverDto.rmv, diverDto.stressRmv);

        const options = DtoSerialization.toOptions(task.options);
        const breathing = BreathingModelFactory.create(options, diver.rmv, tanks, depthConverter);
        const consumption = new Consumption(depthConverter, breathing);
        const plan = PlanningTasks.selectConsumptionPlan(segments, task.isComplex);
        const consumptionOptions: ConsumptionOptions = {
            diver: diver,
            primaryTankReserve: task.consumptionOptions.primaryTankReserve,
            stageTankReserve: task.consumptionOptions.stageTankReserve,
            reserveStrategy: task.consumptionOptions.reserveStrategy,
        };

        const previousTissues = DtoSerialization.toTissues(task.previousTissues);
        const surfaceInterval = new RestingParameters(previousTissues, task.surfaceInterval);
        // Max bottom changes tank consumed bars, so we need it calculate before real profile consumption
        const search = (): number =>
            consumption.calculateMaxBottomTime(plan, tanks, consumptionOptions, options, surfaceInterval);
        const maxTime = PlanningTasks.maxBottomTime(task.skipMaxTime, search);

        // bottom is breathed by the dive breathing model, the ascent from bailout gases as open circuit
        const emergencyAscent = PlanFactory.emergencyAscent(originProfile, options, tanks, breathing,
            surfaceInterval, task.rockBottomTime);
        let timeToSurface = Segments.duration(emergencyAscent);
        timeToSurface = Time.toMinutes(timeToSurface);
        consumption.consumeFromTanks2(originProfile, emergencyAscent, tanks, consumptionOptions);
        // calculated both in one go, so the UI is able to switch between them without recalculation
        const gases = new ConsumptionByGas(depthConverter, breathing).consume(originProfile, emergencyAscent, tanks, consumptionOptions);

        return {
            diveId: task.diveId,
            maxTime: maxTime,
            timeToSurface: timeToSurface,
            tanks: DtoSerialization.toConsumed(tanks),
            gases: DtoSerialization.fromConsumedGases(gases),
            emergencyAscent: DtoSerialization.fromSegments(emergencyAscent),
        };
    }

    private static maxBottomTime(skip: boolean | undefined, search: () => number): number {
        return skip ? 0 : search();
    }

    private static selectConsumptionPlan(segments: Segment[], isComplex: boolean): Segments {
        if(isComplex) {
            return Segments.fromCollection(segments);
        }

        // In simple view we are able to calculate the max time from descent only.
        // Otherwise, the maxTime is always 0 min if already planned dive which takes longer than maximum.
        const descent = segments.slice(0, 1);
        return Segments.fromCollection(descent);
    }

    private static profileParametersFromTask(task: PlanRequestDto, tanks: Tank[], profile: SegmentDto[]): AlgorithmParams {
        const gases = Tanks.toGases(tanks);
        const originPlan = DtoSerialization.toSegments(profile, tanks);
        const segments = Segments.fromCollection(originPlan);
        const options = DtoSerialization.toOptions(task.options);
        const previousTissues = DtoSerialization.toTissues(task.previousTissues);
        const rest = new RestingParameters(previousTissues, task.surfaceInterval);
        const depthConverter = new DepthConverterFactory(options).create();
        const breathing = PlanningTasks.breathingFor(task, options, tanks, depthConverter);
        return AlgorithmParams.forMultilevelDive(segments, gases, options, breathing, rest);
    }

    private static breathingFor(task: PlanRequestDto, options: Options, tanks: Tank[], depthConverter: DepthConverter): BreathingModel {
        return BreathingModelFactory.create(options, task.diver.rmv, tanks, depthConverter);
    }
}
