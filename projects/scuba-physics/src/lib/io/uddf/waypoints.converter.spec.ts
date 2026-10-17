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
});
