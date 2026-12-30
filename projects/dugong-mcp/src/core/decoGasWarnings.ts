import {
    CircuitType, DepthConverterFactory, DtoSerialization, EventDto, EventType, GasMixtures, Options, Segment, SegmentDto, Segments, Tank
} from 'scuba-physics';

/**
 * The library switches gases at the stop depths, so stops far apart may use a deco gas deeper than allowed,
 * which the dive info events don't report. Rebreathers breathe the loop, whose ppO2 the events check.
 */
export const decoGasWarnings = (profile: SegmentDto[], planDuration: number, tanks: Tank[], options: Options): EventDto[] => {
    if (options.rebreather.circuit !== CircuitType.oc) {
        return [];
    }

    const depthConverter = new DepthConverterFactory(options).create();
    // not GasToxicity.switchDepth, which rounds the depth up to the stop distance
    const maxDepth = (fO2: number): number => Math.ceil(depthConverter.fromBar(GasMixtures.mod(options.maxDecoPpO2, fO2)));
    const segments = DtoSerialization.toSegments(profile, tanks);
    const calculated = Segments.fromCollection(segments).partAfter(planDuration);
    const tooDeep = (s: Segment): boolean => s.startDepth === s.endDepth &&
        s.endDepth > maxDepth(s.gas.fO2);
    let runtime = planDuration;

    return calculated.reduce<EventDto[]>((events, segment) => {
        if (tooDeep(segment)) {
            events.push({ type: EventType.highPpO2, timeStamp: runtime, depth: segment.endDepth });
        }

        runtime += segment.duration;
        return events;
    }, []);
};
