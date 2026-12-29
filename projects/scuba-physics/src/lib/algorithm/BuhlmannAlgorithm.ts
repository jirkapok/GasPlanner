import {
    LoadSegment, TissuesValidator, Tissues
} from './Tissues';
import { Gas, Gases, GasesValidator } from '../gases/Gases';
import { Segment, Segments, SegmentsValidator } from '../depths/Segments';
import { DepthConverter, DepthConverterFactory } from '../physics/depth-converter';
import { Time } from '../physics/Time';
import {
    CalculatedProfile, CalculatedProfileStatistics, Ceiling, Event
} from './CalculatedProfile';
import { Options } from './Options';
import { Precision } from '../common/precision';
import { BinaryIntervalSearch, SearchContext } from '../common/BinaryIntervalSearch';
import { Salinity } from '../physics/pressure-converter';
import { AirBreakContext, AlgorithmContext, ContextMemento } from './AlgorithmContext';
import { StandardGases } from '../gases/StandardGases';
import { LoadedTissues } from './Tissues.api';
import {
    AlgorithmParams,
    durationFor, SurfaceIntervalApplied,
    SurfaceIntervalAppliedStatistics,
    SurfaceIntervalParameters
} from './BuhlmannAlgorithmParameters';
import { BreathingModel, OpenCircuitBreathing } from '../ccr/BreathingModel';

type CreateAlgorithmContext = (
    gases: Gases, segments: Segments, options: Options,
    depthConverter: DepthConverter, breathing: BreathingModel, previousTissues: LoadedTissues
) => AlgorithmContext;

export class BuhlmannAlgorithm {
    /** Minutes, longer no decompression limits are not shown, since they are not predicted */
    private static readonly maxNoDecoLimit = 1000;
    /** Prediction of no decompression limit is not calculated beyond this limit in seconds */
    private static readonly maxPredictedNdl = Time.oneMinute * BuhlmannAlgorithm.maxNoDecoLimit;

    /**
     * True, if the no decompression limit in minutes is worth to show, i.e. it is finite and shorter than 1000 minutes.
     * Longer limits mean, the tissues load so slowly, that there is practically no limit.
     */
    public static isValidNoDecoLimit(noDecoLimit: number): boolean {
        return noDecoLimit < BuhlmannAlgorithm.maxNoDecoLimit;
    }

    /**
     * Calculates no decompression limit in minutes.
     * Returns positive number or Infinity, in case there is no more tissues loading
     * usually at small depths (bellow 10 meters).
     */
    public noDecoLimit(algorithmParams: AlgorithmParams): number {
        const { segments, gases, options, surfaceInterval, breathing, startAscentIndex } = algorithmParams;
        const depthConverter = new DepthConverterFactory(options).create();
        const rested = this.applySurfaceInterval(surfaceInterval);
        const context = AlgorithmContext.createForCeilings(gases, segments, options, depthConverter, breathing, rested.finalTissues);
        return this.swimNoDecoLimit(segments, gases, breathing, context, startAscentIndex);
    }

    /**
     * Calculates no decompression limit for every second of the dive, as a dive computer shows it.
     * New limit is predicted when depth or gas changes, ceiling was cleared or before any ceiling,
     * expecting the diver stays at current depth breathing current gas. Otherwise it counts down.
     * This method is slow.
     * @param algorithmParams Not null plan definition, the same as for the decompression method.
     * @returns Seconds remaining till the ceiling isn't at surface for every second of the calculated profile
     * (index is runtime in seconds). 0 while the ceiling isn't at surface. Infinity at surface or for more than 1000 minutes.
     * Empty, if the profile can't be calculated.
     */
    public noDecoLimits(algorithmParams: AlgorithmParams): number[] {
        return Array.from(this.noDecoLimitsSequence(algorithmParams));
    }

    /**
     * The same as noDecoLimits, but yields the limit of every second as soon as it is calculated.
     * Allows to stream the results of this slow calculation.
     */
    public *noDecoLimitsSequence(algorithmParams: AlgorithmParams): Generator<number> {
        const profile = this.decompression(algorithmParams);

        if (profile.errors.length > 0) {
            return;
        }

        yield* this.noDecoLimitsOfProfile(algorithmParams, profile.segments);
    }

    /**
     * The same as noDecoLimitsSequence, but for already calculated profile of the dive, see the decompression method.
     * @param dive Not null dive definition: gases, options, breathing model and surface interval. The plan segments aren't used.
     * @param profile Already calculated profile of the dive: user defined segments followed by the calculated ascent.
     * Nothing is yielded for empty profile.
     */
    public *noDecoLimitsOfProfile(dive: AlgorithmParams, profile: Segment[]): Generator<number> {
        if (profile.length === 0) {
            return;
        }

        const { gases, options, surfaceInterval, breathing } = dive;
        const depthConverter = new DepthConverterFactory(options).create();
        const rested = this.applySurfaceInterval(surfaceInterval);
        const context = AlgorithmContext.createWithoutStatistics(gases, Segments.fromCollection(profile),
            options, depthConverter, breathing, rested.finalTissues);
        let previous: number | undefined;

        for (let index = 0; index < profile.length; index++) {
            const segment = profile[index];
            context.isAscent = index >= dive.startAscentIndex;
            let depth = segment.startDepth;

            for (let elapsed = 0; elapsed < segment.duration; elapsed += Time.oneSecond) {
                const sameLevel = elapsed > 0 && segment.speed === 0;
                previous = this.noDecoLimitAt(context, depth, segment.gas, sameLevel ? previous : undefined);
                yield previous;
                const endDepth = Segment.depthAt(depth, segment.speed, Time.oneSecond);
                this.swimPart(context, new Segment(depth, endDepth, segment.gas, Time.oneSecond));
                depth = endDepth;
            }
        }

        // the final moment at end of the profile, usually at surface
        const last = profile[profile.length - 1];
        yield this.noDecoLimitAt(context, last.endDepth, last.gas, last.speed === 0 ? previous : undefined);
    }

    /**
     * Takes current tissues (usually at end of the dive) and applies required surface interval.
     * This simulates diver resting at surface and breathing air for required time.
     * This method is faster then the statistics method.
     * @param surfaceInterval Not null surface interval definition.
     * @returns tissues at end of the surface interval.
     */
    public applySurfaceInterval(surfaceInterval: SurfaceIntervalParameters): SurfaceIntervalApplied {
        const result = this.applySurfaceIntervalInternal(
            surfaceInterval,
            AlgorithmContext.createWithoutStatistics,
            () => ({
                finalTissues: Tissues.createLoadedAt(surfaceInterval.altitude)
            }),
            (context) => ({
                finalTissues: context.finalTissues
            })
        );

        return result;
    }

    /**
     * Takes current tissues (usually at end of the dive) and applies required surface interval.
     * This simulates diver resting at surface and breathing air for required time.
     * Collects statistics during the surface interval. It is slow, use only to collect statistics.
     * @param surfaceInterval Not null surface interval definition.
     * @returns tissues, Tissues loading, Tissues Overpressures of the surface interval.
     */
    public applySurfaceIntervalStatistics(surfaceInterval: SurfaceIntervalParameters): SurfaceIntervalAppliedStatistics {
        const result = this.applySurfaceIntervalInternal(
            surfaceInterval,
            AlgorithmContext.createForFullStatistics,
            () => ({
                finalTissues: Tissues.createLoadedAt(surfaceInterval.altitude),
                tissueOverPressures: []
            }),
            (context) => ({
                finalTissues: context.finalTissues,
                tissueOverPressures: context.tissueOverPressures
            })
        );

        return result;
    }

    /**
     * Does not generate decompression ascent. To use it first use "decompression" method.
     * Only collects dive statistics like ceilings, tissues overpressures or Tissues loading.
     * This method is slow.
     * @param algorithmParams Not null dive definition all parameters see container definition.
     */
    public decompressionStatistics(algorithmParams: AlgorithmParams): CalculatedProfileStatistics {
        const { segments, gases, options, surfaceInterval, breathing } = algorithmParams;
        // No validation here, since profile is already calculated
        const newSegments = segments.copy();
        const rested = this.applySurfaceInterval(surfaceInterval);
        const depthConverter = new DepthConverterFactory(options).create();
        const context = AlgorithmContext.createForFullStatistics(gases, newSegments, options, depthConverter, breathing,
            rested.finalTissues);
        this.swimPlan(context, algorithmParams.startAscentIndex);
        return this.toFullProfile(context, algorithmParams);
    }

    /**
     * Calculates decompression: generating missing ascent for the planned profile.
     * For other profile data, like ceiling, Tissue loadings or saturation overpressures history use decompressionStatistics method.
     * This method is faster then the statistics methods.
     * @param algorithmParams Not null dive definition all parameters see container definition.
     */
    public decompression(algorithmParams: AlgorithmParams): CalculatedProfile {
        const { segments, gases, options, surfaceInterval, breathing } = algorithmParams;
        const newSegments = segments.copy();
        const errors = this.validate(segments, gases, breathing);
        if (errors.length > 0) {
            const origProfile = newSegments.mergeFlat(segments.length);
            return CalculatedProfile.fromErrors(origProfile, errors);
        }

        const rested = this.applySurfaceInterval(surfaceInterval);
        const depthConverter = new DepthConverterFactory(options).create();
        const context = AlgorithmContext.createWithoutStatistics(gases, newSegments, options, depthConverter, breathing,
            rested.finalTissues);
        this.swimPlan(context, algorithmParams.startAscentIndex);
        context.markAverageDepth();
        context.isAscent = true;
        let nextStop = context.nextStop(context.currentDepth);

        // for performance reasons we don't want to iterate each second, instead we iterate by 3m steps where the changes happen.
        while (nextStop >= 0 && !context.isAtSurface) {
            // Next steps need to be in this order
            this.tryGasSwitch(context); // multiple gas switches may happen before first deco stop
            this.stayAtDecoStop(context, nextStop);
            this.stayAtSafetyStop(context);
            this.ascentToNextStop(context, nextStop);
            nextStop = context.nextStop(nextStop);
        }

        return this.toSimpleProfile(context, algorithmParams);
    }

    private toFullProfile(context: AlgorithmContext, algorithmParams: AlgorithmParams): CalculatedProfileStatistics {
        const merged = context.segments.mergeFlat(algorithmParams.segments.length);
        return CalculatedProfileStatistics.fromStatisticsProfile(merged, context.ceilings,
            context.tissueOverPressures, context.finalTissues, context.tissuesHistory);
    }

    private toSimpleProfile(context: AlgorithmContext, algorithmParams: AlgorithmParams): CalculatedProfile {
        const merged = context.segments.mergeFlat(algorithmParams.segments.length);
        return CalculatedProfile.fromProfile(merged, context.finalTissues);
    }

    private applySurfaceIntervalInternal<TResult extends SurfaceIntervalApplied>(
        { previousTissues, altitude, surfaceInterval }: SurfaceIntervalParameters,
        createContext: CreateAlgorithmContext,
        toErrorResult: () => TResult,
        toValidResult: (c: AlgorithmContext) => TResult
    ): TResult {
        if(!TissuesValidator.valid(previousTissues)) {
            throw Error('Provided tissues collection isn`t valid. It needs have valid items of 16 compartments ordered by halftime.');
        }

        if(altitude < 0) {
            throw Error('Altitude needs to be positive number or 0.');
        }

        if(surfaceInterval < 0) {
            throw Error('Surface interval needs to be positive number or 0.');
        }

        if(surfaceInterval === Number.POSITIVE_INFINITY) {
            return toErrorResult();
        }

        // at surface, there is no depth change, even we are at different elevation and we are always breathing air
        const segments = new Segments();
        const restingSegment = segments.addFlat(StandardGases.air, surfaceInterval);
        const gases = new Gases();
        gases.add(StandardGases.air);
        // the only option affecting depth converter is current altitude
        const options = new Options(1, 1, 1.6, 1.6, Salinity.salt);
        options.altitude = altitude;
        const depthConverter = new DepthConverterFactory(options).create();
        const breathing = new OpenCircuitBreathing(depthConverter); // at surface always breathing air
        const context = createContext(gases, segments, options, depthConverter, breathing, previousTissues);
        this.swim(context, restingSegment);
        // we don't have here the saturation from the dive, so we can return only the surface changes
        return toValidResult(context);
    }

    private tryGasSwitch(context: AlgorithmContext) {
        if (!context.usesGasSwitching) {
            return;
        }

        const newGas: Gas = context.bestDecoGas();

        if (context.shouldSwitchTo(newGas)) {
            context.currentGas = newGas;
            const stop = context.addGasSwitchSegment();
            this.swim(context, stop);
        }
    }

    private stayAtDecoStop(context: AlgorithmContext, nextStop: number): void {
        if (this.needsDecoStop(context, nextStop)) {
            const memento = context.createMemento();

            const searchContext: SearchContext = {
                // choosing the step based on max. deco for middle experienced divers
                estimationStep: Time.oneMinute * 20,
                initialValue: 0,
                maxValue: Time.oneDay,
                doWork: (newDuration) => this.swimDecoStop(context, memento, newDuration),
                // max stop duration was chosen as one day which may not be enough for saturation divers
                meetsCondition: () => this.needsDecoStop(context, nextStop),
            };

            const interval = new BinaryIntervalSearch();
            // the algorithm returns lowest value, so the last second where the deco isn't enough
            // so we need to add one more second to be safe and adjust it to the required rounding
            // of the runtime at end of the stop.
            const stopDuration = interval.search(searchContext) + Time.oneSecond;
            const rounded = context.roundStopDuration(memento.runTime, stopDuration);
            this.swimDecoStop(context, memento, rounded);
        }
    }

    private swimDecoStop(context: AlgorithmContext, memento: ContextMemento, stopDuration: number): void {
        context.restore(memento);

        // Air breaks prolong the deco, so we need to count with them also in stop estimation
        this.stayAtStop(context, stopDuration);
    }

    private stayAtSafetyStop(context: AlgorithmContext): void {
        if (context.addSafetyStop) {
            const rounded = context.roundStopDuration(context.runTime, Time.safetyStopDuration);
            this.stayAtStop(context, rounded);
        }
    }

    private stayAtStop(context: AlgorithmContext, stopDuration: number): void {
        if (context.shouldAddAirBreaks) {
            this.swimOxygenStop(context, stopDuration);
        } else {
            this.swimStopDuration(context, stopDuration);
        }
    }

    /**
     *  Air break process:
     *  1. stay on oxygen up to max O2 time
     *  2. switch to back gas for the break time
     *  3. repeat until there is no more deco time
     **/
    private swimOxygenStop(context: AlgorithmContext, totalStopDuration: number): void {
        const airBreak = new AirBreakContext(context, totalStopDuration);

        while(airBreak.needsStop) {
            // here we don't count with gas switch duration (it is part of the stop)
            airBreak.switchStopGas();
            this.swimStopDuration(context, airBreak.stopDuration);
            airBreak.subtractStopDuration();
        }

        // consider stay with last used gas, if breathable during ascent
        // we started on oxygen, so we should switch back to breathable gas during ascent
        context.currentGas = StandardGases.oxygen;
    }

    private swimStopDuration(context: AlgorithmContext, stopDuration: number): void {
        const decoStop = context.addStopSegment(stopDuration);
        this.swim(context, decoStop);
    }

    /* there is NO better option then to try, since we can't predict the tissues loading */
    private needsDecoStop(context: AlgorithmContext, nextStop: number): boolean {
        if (nextStop >= context.ceiling()) {
            return false;
        }

        // only in case the offgasing is faster than ascent to next stop.
        const memento = context.createMemento();
        this.ascentToNextStop(context, nextStop);
        const result = nextStop < context.ceiling();
        context.restore(memento);
        return result;
    }

    private ascentToNextStop(context: AlgorithmContext, nextStop: number): void {
        const depthDifference = context.currentDepth - nextStop;
        const duration = durationFor(depthDifference, context.ascentSpeed);
        const ascent = context.addAscentSegment(nextStop, duration);
        this.swim(context, ascent);
    }

    private validate(segments: Segments, gases: Gases, breathing: BreathingModel): Event[] {
        const segmentErrors = SegmentsValidator.validate(segments, gases);
        if (segmentErrors.length > 0) {
            return segmentErrors;
        }

        const gasMessages = GasesValidator.validate(gases);
        if (gasMessages.length > 0) {
            return gasMessages;
        }

        return breathing.validate();
    }

    /**
     * Swims all segments of the context.
     * @param startAscentIndex segments from this index are breathed as ascent (e.g. eCCR deco setpoint)
     */
    private swimPlan(context: AlgorithmContext, startAscentIndex: number): void {
        const segments = context.segments.items;
        // initial ceiling doesn't have to be 0m, because of previous tissues loading.
        context.addStatistics(segments[0].startDepth);

        segments.forEach((segment, index) => {
            context.isAscent = index >= startAscentIndex;
            this.swim(context, segment);
        });
    }

    private swim(context: AlgorithmContext, segment: Segment) {
        let startDepth = segment.startDepth;
        const interval = Time.oneSecond;

        for (let elapsed = 0; elapsed < segment.duration; elapsed += interval) {
            const endDepth = Segment.depthAt(startDepth, segment.speed, interval);
            const part = new Segment(startDepth, endDepth, segment.gas, interval);
            this.swimPart(context, part);
            startDepth = part.endDepth;
        }
    }

    private swimPart(context: AlgorithmContext, segment: Segment) {
        const loadSegment = this.toLoadSegment(context.depthConverter, segment);
        context.loadTissues(loadSegment, context.inspiredGas(segment));
        context.runTime += segment.duration;
        context.addStatistics(segment.averageDepth);
    }

    /**
     * Simply continue from currently planned segments, expecting diver stays in the same depth breathing the same gas.
     */
    private swimNoDecoLimit(segments: Segments, gases: Gases, breathing: BreathingModel, context: AlgorithmContext,
        startAscentIndex: number): number {
        const errorMessages = this.validate(segments, gases, breathing);
        if (errorMessages.length > 0) {
            return 0;
        }

        // possible performance optimization: don't swim the whole profile, only till we reach NDL
        this.swimPlan(context, startAscentIndex);
        // We may already passed the Ndl during descent or user defined profile

        const currentNdl = this.currentNdl(context.ceilings);
        if (currentNdl !== Number.POSITIVE_INFINITY) {
            return currentNdl;
        }

        context = context.withoutStatistics();
        return this.predictNoDecoLimit(segments, context);
    }

    /**
     * @param previous no decompression limit of previous second at the same level, undefined if depth or gas changed
     */
    private noDecoLimitAt(context: AlgorithmContext, depth: number, gas: Gas, previous?: number): number {
        if (context.ceiling() > 0) {
            return 0;
        }

        // zero means the ceiling was just cleared, so new prediction is needed
        if (previous !== undefined && previous > 0) {
            return previous - 1;
        }

        return this.predictNoDecoLimitAt(context, depth, gas);
    }

    /** Seconds till the ceiling isn't at surface, when staying at the depth. Context is restored after the prediction. */
    private predictNoDecoLimitAt(context: AlgorithmContext, depth: number, gas: Gas): number {
        if (depth <= 0) {
            return Number.POSITIVE_INFINITY;
        }

        const start = context.createMemento();
        const startTime = context.runTime;
        const minuteHover = new Segment(depth, depth, gas, Time.oneMinute);
        const minuteLoad = this.toLoadSegment(context.depthConverter, minuteHover);
        const inspired = context.inspiredGas(minuteHover);
        let beforeMinute = start;
        let change = 1;

        // fast search by minutes
        while (context.ceiling() <= 0 && change > 0 && context.runTime - startTime < BuhlmannAlgorithm.maxPredictedNdl) {
            beforeMinute = context.createMemento();
            change = context.loadTissues(minuteLoad, inspired);
            context.runTime += Time.oneMinute;
        }

        let result = Number.POSITIVE_INFINITY;

        if (context.ceiling() > 0) {
            // exact second within the last minute
            context.restore(beforeMinute);
            const secondLoad = this.toLoadSegment(context.depthConverter, new Segment(depth, depth, gas, Time.oneSecond));

            while (context.ceiling() <= 0) {
                context.loadTissues(secondLoad, inspired);
                context.runTime += Time.oneSecond;
            }

            result = context.runTime - startTime;
        }

        context.restore(start);
        return result;
    }

    private predictNoDecoLimit(segments: Segments, context: AlgorithmContext): number {
        const last = segments.last();
        const depth = last.endDepth;
        const hover = new Segment(depth, depth, last.gas, Time.oneMinute);
        const hoverLoad = this.toLoadSegment(context.depthConverter, hover);
        const gas = context.inspiredGas(hover);
        let change = 1;

        while (context.ceiling() <= 0 && change > 0) {
            change = context.loadTissues(hoverLoad, gas);
            context.runTime += Time.oneMinute;
        }

        if (change === 0 || depth === 0) {
            return Number.POSITIVE_INFINITY;
        }

        const result = this.floorNdl(context.runTime);
        return result;
    }

    private floorNdl(ndlSeconds: number): number {
        let result = Time.toMinutes(ndlSeconds);
        result = Precision.floor(result);
        // We went one minute past a ceiling of "0"
        return result - 1;
    }

    /** Fastest way to get Ndl from current Decompression profile.
     * Returns infinity, if the profile isn't decompression. */
    private currentNdl(ceilings: Ceiling[]): number {
        for (let index = 0; index < ceilings.length; index += Time.oneMinute) {
            const ceiling = ceilings[index];
            if (ceiling.notAtSurface) {
                const minutes = this.floorNdl(ceiling.time);
                return minutes;
            }
        }

        return Number.POSITIVE_INFINITY;
    }

    private toLoadSegment(depthConverter: DepthConverter, segment: Segment): LoadSegment {
        // because surface pressure was added during the conversion
        const speed = depthConverter.toBar(segment.speed) - depthConverter.surfacePressure;

        return {
            startPressure: depthConverter.toBar(segment.startDepth),
            duration: segment.duration,
            speed: speed
        };
    }
}
