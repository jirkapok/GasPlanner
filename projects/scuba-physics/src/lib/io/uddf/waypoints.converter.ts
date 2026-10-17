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

    private static withoutSurfacing(waypoints: UddfWaypoint[]): UddfWaypoint[] {
        let lastDeep = waypoints.length - 1;
        while (lastDeep >= 0 && waypoints[lastDeep].depth <= 0) {
            lastDeep--;
        }

        return waypoints.slice(0, lastDeep + 1);
    }
}
