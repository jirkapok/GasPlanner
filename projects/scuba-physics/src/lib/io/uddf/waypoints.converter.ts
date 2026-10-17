import { Precision } from '../../common/precision';
import { UddfWaypoint } from './uddf.model';

/** Plain segment, in meters and seconds, using mix id instead of gas or tank. */
export interface SegmentRecord {
    /** in meters */
    startDepth: number;
    /** in meters */
    endDepth: number;
    /** in seconds */
    duration: number;
    mixId: string;
}

export class WaypointsConverter {
    /** in meters, maximum depth error to consider two segments collinear */
    public static readonly collinearTolerance = 0.01;

    /**
     * Converts calculated segments to waypoints starting at the surface.
     * Consecutive collinear segments with the same mix are merged into one waypoint.
     */
    public static fromSegments(segments: SegmentRecord[]): UddfWaypoint[] {
        if (segments.length === 0) {
            return [];
        }

        const merged = WaypointsConverter.mergeCollinear(segments);
        const waypoints: UddfWaypoint[] = [{ depth: 0, divetime: 0, switchMix: merged[0].mixId }];
        let time = 0;
        let mixId = merged[0].mixId;

        for (const segment of merged) {
            time += segment.duration;
            const waypoint: UddfWaypoint = {
                depth: Precision.roundTwoDecimals(segment.endDepth),
                divetime: Precision.roundTwoDecimals(time)
            };

            if (segment.mixId !== mixId) {
                // the switch takes effect at start of this segment, i.e. on the previous waypoint
                waypoints[waypoints.length - 1].switchMix = segment.mixId;
                mixId = segment.mixId;
            }

            waypoints.push(waypoint);
        }

        return waypoints;
    }

    /**
     * Converts waypoints to segments, one segment per consecutive pair of waypoints.
     * @param startMix mix used, if the first waypoint doesn't define switchMix
     * @param dropSurfacing removes trailing surface waypoints and the segment reaching the surface
     */
    public static toSegments(waypoints: UddfWaypoint[], startMix: string, dropSurfacing: boolean): SegmentRecord[] {
        const points = dropSurfacing ? WaypointsConverter.withoutSurfacing(waypoints) : waypoints;
        const segments: SegmentRecord[] = [];
        let mixId = points.length > 0 && points[0].switchMix ? points[0].switchMix : startMix;

        for (let index = 1; index < points.length; index++) {
            const start = points[index - 1];
            const end = points[index];
            const duration = end.divetime - start.divetime;

            if (duration > 0) {
                segments.push({ startDepth: start.depth, endDepth: end.depth, duration, mixId });
            }

            if (end.switchMix) {
                mixId = end.switchMix;
            }
        }

        return segments;
    }

    private static mergeCollinear(segments: SegmentRecord[]): SegmentRecord[] {
        const result: SegmentRecord[] = [{ ...segments[0] }];

        for (let index = 1; index < segments.length; index++) {
            const current = segments[index];
            const previous = result[result.length - 1];

            if (WaypointsConverter.areCollinear(previous, current)) {
                previous.endDepth = current.endDepth;
                previous.duration += current.duration;
            } else {
                result.push({ ...current });
            }
        }

        return result;
    }

    private static areCollinear(previous: SegmentRecord, current: SegmentRecord): boolean {
        if (previous.mixId !== current.mixId) {
            return false;
        }

        const totalDuration = previous.duration + current.duration;
        const chordDepthAtJoint = previous.startDepth +
            (current.endDepth - previous.startDepth) * previous.duration / totalDuration;
        return Math.abs(chordDepthAtJoint - previous.endDepth) <= WaypointsConverter.collinearTolerance;
    }

    private static withoutSurfacing(waypoints: UddfWaypoint[]): UddfWaypoint[] {
        let lastDeep = waypoints.length - 1;
        while (lastDeep >= 0 && waypoints[lastDeep].depth <= 0) {
            lastDeep--;
        }

        return waypoints.slice(0, lastDeep + 1);
    }
}
