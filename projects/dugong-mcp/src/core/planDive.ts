import {
    BuhlmannAlgorithm, Consumption, ConsumptionResultDto, DiveInfoResultDto, Diver, DtoSerialization, EventDto, EventType, GasDensity,
    Options, PlanningTasks, PlanRequestDto, Precision, ProfileChartDataFactory, ProfileTissues, SafetyStop, Salinity, SegmentDto, Segments,
    Tank, Time
} from 'scuba-physics';
import { PlanDiveInput } from './planDiveInput';
import { DecoStop, DiveEvent, disclaimer, eventText, PlanDiveResult, PlannedSegment, TankResult } from './planDiveResult';
import { createPlanRows, isComplexDive } from './planRows';
import { profileTable } from './profileTable';
import { createShareLink, ShareLink } from './shareLink';

type InputOptions = NonNullable<PlanDiveInput['options']>;

const salinities: Record<NonNullable<InputOptions['salinity']>, Salinity> = {
    fresh: Salinity.fresh,
    brackish: Salinity.brackish,
    salt: Salinity.salt
};

const safetyStops: Record<NonNullable<InputOptions['safetyStop']>, SafetyStop> = {
    never: SafetyStop.never,
    auto: SafetyStop.auto,
    always: SafetyStop.always
};

/** Options of a new dive in the application (see OptionsService constructor) overridden by the input */
const createOptions = (source: InputOptions = {}): Options => {
    const options = new Options();
    options.salinity = Salinity.fresh;
    options.safetyStop = SafetyStop.auto;

    options.gfLow = source.gfLow !== undefined ? source.gfLow / 100 : options.gfLow;
    options.gfHigh = source.gfHigh !== undefined ? source.gfHigh / 100 : options.gfHigh;
    options.salinity = source.salinity ? salinities[source.salinity] : options.salinity;
    options.safetyStop = source.safetyStop ? safetyStops[source.safetyStop] : options.safetyStop;
    options.altitude = source.altitude ?? options.altitude;
    options.maxPpO2 = source.maxPpO2 ?? options.maxPpO2;
    options.maxDecoPpO2 = source.maxDecoPpO2 ?? options.maxDecoPpO2;
    options.ascentSpeed50perc = source.ascentSpeed50perc ?? options.ascentSpeed50perc;
    options.ascentSpeed50percTo6m = source.ascentSpeed50percTo6m ?? options.ascentSpeed50percTo6m;
    options.ascentSpeed6m = source.ascentSpeed6m ?? options.ascentSpeed6m;
    options.descentSpeed = source.descentSpeed ?? options.descentSpeed;
    options.lastStopDepth = source.lastStopDepth ?? options.lastStopDepth;
    options.gasSwitchDuration = source.gasSwitchDuration ?? options.gasSwitchDuration;
    options.problemSolvingDuration = source.problemSolvingDuration ?? options.problemSolvingDuration;
    return options;
};

const createTanks = (source: PlanDiveInput['tanks']): Tank[] => source.map((t, index) => {
    const tank = new Tank(t.size, t.startPressure, t.o2);
    tank.assignGas(t.o2, t.he ?? 0);
    tank.id = index + 1;
    return tank;
});

const createRequest = (input: PlanDiveInput, options: Options, tanks: Tank[], plan: Segments): PlanRequestDto => {
    const diver = new Diver(input.diver?.rmv ?? Diver.defaultSac, input.diver?.stressRmv);
    return {
        diveId: 1,
        // metric input, the working pressure is needed only for imperial units
        tanks: DtoSerialization.fromTanks(tanks.map(t => ({ id: t.id, workingPressureBars: 0, tank: t, enabled: true }))),
        plan: DtoSerialization.fromSegments(plan.items),
        options: DtoSerialization.fromOptions(options),
        diver: DtoSerialization.fromDiver(diver),
        // first dive of the day, as the application plans it
        previousTissues: DtoSerialization.fromTissues(ProfileTissues.createAtSurface(options.altitude)),
        surfaceInterval: Number.POSITIVE_INFINITY
    };
};

const minutes = (seconds: number): number => Precision.round(Time.toMinutes(seconds), 1);

const eventMessage = (event: EventDto, noDecoLimit: number): string | undefined => {
    if (event.type === EventType.noDecoEnd) {
        return `No decompression time for current depth exceeded (For no decompression dive set dive time maximum to ${noDecoLimit} min)!`;
    }

    return eventText(event.type);
};

const toEvents = (events: EventDto[], noDecoLimit: number): DiveEvent[] => events
    .map(e => ({ event: e, message: eventMessage(e, noDecoLimit) }))
    .filter((e): e is { event: EventDto; message: string } => e.message !== undefined)
    .map(e => ({
        type: EventType[e.event.type],
        runtime: minutes(e.event.timeStamp),
        depth: Precision.round(e.event.depth, 1),
        message: e.message
    }));

/** Split by time, the algorithm may merge the last user segment with the following calculated stop */
const toDecoStops = (profile: SegmentDto[], planDuration: number, tanks: Tank[]): DecoStop[] => Segments
    .fromCollection(DtoSerialization.toSegments(profile, tanks))
    .partAfter(planDuration)
    // shorter than 1 s is only rounding leftover of the split segment
    .filter(s => s.startDepth === s.endDepth && s.endDepth > 0 && s.duration >= 1)
    .map(s => ({ depth: Precision.round(s.endDepth, 1), duration: minutes(s.duration), gas: s.gas.name }));

const toTanks = (tanks: Tank[], consumption: ConsumptionResultDto): TankResult[] => tanks.map((tank, index) => {
    const consumed = consumption.tanks.find(c => c.id === tank.id);
    tank.consumedVolume = consumed?.consumedVolume ?? 0;
    tank.reserveVolume = consumed?.reserveVolume ?? 0;
    return {
        index: index + 1,
        gas: tank.name,
        size: tank.size,
        startPressure: tank.startPressure,
        endPressure: Precision.round(tank.endPressure, 1),
        reservePressure: Precision.round(tank.reserve, 1),
        consumedVolume: Precision.round(tank.consumedVolume, 1),
        hasReserve: tank.hasReserve
    };
});

const toPlannedSegments = (plan: Segments, added: boolean[]): PlannedSegment[] => plan.items.map((s, index) => ({
    startDepth: Precision.round(s.startDepth, 1),
    endDepth: Precision.round(s.endDepth, 1),
    duration: minutes(s.duration),
    gas: s.gas.name,
    added: added[index]
}));

const failed = (errors: string[]): PlanDiveResult => ({
    segments: [],
    shareUrlReasons: [],
    noDecoDive: false,
    noDecoLimit: 0,
    runtime: 0,
    timeToSurface: 0,
    maxDepth: 0,
    averageDepth: 0,
    decoStops: [],
    tanks: [],
    cns: 0,
    otu: 0,
    maxDensity: { density: 0, depth: 0, gas: '' },
    events: [],
    errors: errors,
    disclaimer: disclaimer
});

const toResult = (input: PlanDiveInput, plan: Segments, added: boolean[], tanks: Tank[], profile: SegmentDto[],
    info: DiveInfoResultDto, consumption: ConsumptionResultDto, link: ShareLink): PlanDiveResult => {
    const density = DtoSerialization.toDensity(info.density);
    // multilevel dive has no single bottom time to compare with the no decompression limit
    const noDecoDive = input.segments ? info.ceilings.every(c => c.depth <= 0) : (input.bottomTime ?? 0) <= info.noDeco;
    const calculated = DtoSerialization.toSegments(profile, tanks);
    const totalDuration = Segments.duration(calculated);
    return {
        segments: toPlannedSegments(plan, added),
        ...(link.shareUrl ? { shareUrl: link.shareUrl } : {}),
        shareUrlReasons: link.reasons,
        noDecoDive: noDecoDive,
        // infinite or too long in shallow depths, where the tissues don't load enough to require decompression
        noDecoLimit: BuhlmannAlgorithm.isValidNoDecoLimit(info.noDeco) ? info.noDeco : null,
        runtime: minutes(totalDuration),
        timeToSurface: Precision.round(consumption.timeToSurface, 1),
        maxDepth: Precision.round(Math.max(...profile.map(s => s.endDepth)), 1),
        averageDepth: Precision.round(info.averageDepth, 1),
        decoStops: toDecoStops(profile, plan.duration, tanks),
        tanks: toTanks(tanks, consumption),
        cns: Math.round(info.cns),
        otu: Math.round(info.otu),
        maxDensity: {
            density: Precision.round(density.density, 2),
            depth: Precision.round(density.depth, 1),
            gas: density.gas.name
        },
        events: toEvents(info.events, info.noDeco),
        errors: [],
        disclaimer: disclaimer,
        chart: ProfileChartDataFactory.create(calculated, info.ceilings),
        profileTable: profileTable(calculated)
    };
};

/** Plans an open circuit dive the same way as the application plans a new dive */
export const planDive = (input: PlanDiveInput): PlanDiveResult => {
    const options = createOptions(input.options);
    const tanks = createTanks(input.tanks);
    const { plan, added, errors } = createPlanRows(input, tanks, options);

    if (errors.length > 0) {
        return failed(errors);
    }

    const request = createRequest(input, options, tanks, plan);
    const profile = PlanningTasks.calculateDecompression(request).profile;

    if (profile.errors.length > 0) {
        return failed(profile.errors.map(e => e.message ?? eventText(e.type) ?? 'The dive can\'t be calculated.'));
    }

    const info = PlanningTasks.diveInfo({
        ...request,
        eventOptions: { maxDensity: GasDensity.recommendedMaximum },
        calculatedProfile: profile.segments,
        calculatedTissues: profile.finalTissues,
        previousCns: 0,
        previousCnsExposures: []
    });

    const isComplex = isComplexDive(tanks, plan.items, options);
    const consumption = PlanningTasks.calculateConsumption({
        diveId: request.diveId,
        isComplex: isComplex,
        plan: request.plan,
        profile: profile.segments,
        options: request.options,
        consumptionOptions: {
            diver: request.diver,
            primaryTankReserve: Consumption.defaultPrimaryReserve,
            stageTankReserve: Consumption.defaultStageReserve,
            reserveStrategy: options.reserveStrategy
        },
        tanks: request.tanks,
        previousTissues: request.previousTissues,
        surfaceInterval: request.surfaceInterval,
        rockBottomTime: 0
    });

    const link = createShareLink(
        { tanks: request.tanks, plan: request.plan, diver: request.diver, options: request.options },
        isComplex
    );

    return toResult(input, plan, added, tanks, profile.segments, info, consumption, link);
};
