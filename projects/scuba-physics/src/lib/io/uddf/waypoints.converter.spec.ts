import { WaypointsConverter } from './waypoints.converter';
import { UddfWaypoint } from './uddf.model';

describe('WaypointsConverter', () => {
    describe('toSegments', () => {
        const air = 'mix-21-0';
        const plan: UddfWaypoint[] = [
            { depth: 0, divetime: 0, switchMix: air },
            { depth: 30, divetime: 120 },
            { depth: 30, divetime: 1320 },
            { depth: 5, divetime: 1500 },
            { depth: 5, divetime: 1680 },
            { depth: 0, divetime: 1740 }
        ];

        it('drops surfacing segment', () => {
            const segments = WaypointsConverter.toSegments(plan, air, true);
            expect(segments.length).toBe(4);
            expect(segments[3]).toEqual({ startDepth: 5, endDepth: 5, duration: 180, mixId: air });
        });

        it('keeps surfacing segment when asked', () => {
            const segments = WaypointsConverter.toSegments(plan, air, false);
            expect(segments.length).toBe(5);
            expect(segments[4]).toEqual({ startDepth: 5, endDepth: 0, duration: 60, mixId: air });
        });

        it('drops all trailing surface waypoints', () => {
            const withSurface = [...plan, { depth: 0, divetime: 1800 }, { depth: 0, divetime: 1860 }];
            const segments = WaypointsConverter.toSegments(withSurface, air, true);
            expect(segments.length).toBe(4);
            expect(segments[3].endDepth).toBe(5);
        });

        it('applies switch mix from next segment', () => {
            const switched = plan.map(w => ({ ...w }));
            switched[3].switchMix = 'mix-50-0';
            const segments = WaypointsConverter.toSegments(switched, air, false);
            expect(segments[2].mixId).toBe(air);
            expect(segments[3].mixId).toBe('mix-50-0');
            expect(segments[4].mixId).toBe('mix-50-0');
        });

        it('merges duplicate divetime without zero duration segment', () => {
            const duplicate: UddfWaypoint[] = [
                { depth: 0, divetime: 0 },
                { depth: 30, divetime: 120 },
                { depth: 30, divetime: 120, switchMix: 'mix-32-0' },
                { depth: 30, divetime: 600 },
                { depth: 0, divetime: 800 }
            ];
            const segments = WaypointsConverter.toSegments(duplicate, air, false);
            expect(segments.length).toBe(3);
            expect(segments.every(s => s.duration > 0)).toBeTrue();
            expect(segments[1].mixId).toBe('mix-32-0');
        });
    });

    describe('fromSegments', () => {
        const air = 'mix-21-0';
        const ean50 = 'mix-50-0';

        it('starts at surface with first mix', () => {
            const waypoints = WaypointsConverter.fromSegments([
                { startDepth: 0, endDepth: 30, duration: 120, mixId: air },
                { startDepth: 30, endDepth: 0, duration: 300, mixId: air }
            ]);
            expect(waypoints).toEqual([
                { depth: 0, divetime: 0, switchMix: air },
                { depth: 30, divetime: 120 },
                { depth: 0, divetime: 420 }
            ]);
        });

        it('merges collinear segments with the same mix', () => {
            const waypoints = WaypointsConverter.fromSegments([
                { startDepth: 0, endDepth: 15, duration: 60, mixId: air },
                { startDepth: 15, endDepth: 30, duration: 60, mixId: air },
                { startDepth: 30, endDepth: 0, duration: 300, mixId: air }
            ]);
            expect(waypoints.length).toBe(3);
            expect(waypoints[1]).toEqual({ depth: 30, divetime: 120 });
        });

        it('does not merge collinear segments with different mix', () => {
            const waypoints = WaypointsConverter.fromSegments([
                { startDepth: 0, endDepth: 15, duration: 60, mixId: air },
                { startDepth: 15, endDepth: 30, duration: 60, mixId: ean50 },
                { startDepth: 30, endDepth: 0, duration: 300, mixId: ean50 }
            ]);
            expect(waypoints.length).toBe(4);
            expect(waypoints[1]).toEqual({ depth: 15, divetime: 60, switchMix: ean50 });
        });

        it('writes switch mix only on change', () => {
            const waypoints = WaypointsConverter.fromSegments([
                { startDepth: 0, endDepth: 30, duration: 120, mixId: air },
                { startDepth: 30, endDepth: 30, duration: 600, mixId: air },
                { startDepth: 30, endDepth: 21, duration: 60, mixId: air },
                { startDepth: 21, endDepth: 21, duration: 60, mixId: ean50 },
                { startDepth: 21, endDepth: 0, duration: 300, mixId: ean50 }
            ]);
            const switches = waypoints.filter(w => w.switchMix);
            expect(switches.length).toBe(2);
            expect(waypoints[3]).toEqual({ depth: 21, divetime: 780, switchMix: ean50 });
            expect(waypoints[waypoints.length - 1].depth).toBe(0);
        });

        it('rounds depth to two decimals', () => {
            const waypoints = WaypointsConverter.fromSegments([
                { startDepth: 0, endDepth: 12.3456, duration: 60.4, mixId: air },
                { startDepth: 12.3456, endDepth: 0, duration: 120, mixId: air }
            ]);
            expect(waypoints[1].depth).toBe(12.35);
            expect(waypoints[1].divetime).toBe(60.4);
        });
    });
});
