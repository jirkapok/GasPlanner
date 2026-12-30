import { Ceiling } from '../algorithm/CalculatedProfile';
import { Segment } from '../depths/Segments';
import { StandardGases } from '../gases/StandardGases';
import { maxCeilingSamples, ProfileChartCeiling, ProfileChartDataFactory } from './ProfileChartData';

describe('Profile chart data', () => {
    const profile = [
        new Segment(0, 30.004, StandardGases.air, 100),
        new Segment(30, 30, StandardGases.air, 1100),
        new Segment(30, 21, StandardGases.air, 60),
        new Segment(21, 21, StandardGases.ean50, 120),
        new Segment(21, 0, StandardGases.ean50, 140)
    ];

    const ceilingsOf = (count: number, depthAt: (second: number) => number): Ceiling[] =>
        Array.from({ length: count }, (_, second) => new Ceiling(second, depthAt(second)));

    /** Depth of the line drawn through the samples */
    const interpolate = (samples: ProfileChartCeiling[], second: number): number => {
        const next = samples.findIndex(s => s.second >= second);
        const to = samples[next];
        const from = samples[Math.max(next - 1, 0)];
        const ratio = to.second === from.second ? 0 : (second - from.second) / (to.second - from.second);
        return from.depth + (to.depth - from.depth) * ratio;
    };

    it('takes every segment of the profile with its gas', () => {
        const { segments } = ProfileChartDataFactory.create(profile, []);

        expect(segments.length).toBe(5);
        expect(segments[0]).toEqual({ startDepth: 0, endDepth: 30, seconds: 100, gas: 'Air' });
        expect(segments[3]).toEqual({ startDepth: 21, endDepth: 21, seconds: 120, gas: 'EAN50' });
    });

    it('marks gas switch at the start of the first segment with another gas', () => {
        const { gasSwitches } = ProfileChartDataFactory.create(profile, []);

        expect(gasSwitches).toEqual([{ second: 1260, depth: 21, gas: 'EAN50' }]);
    });

    it('has no gas switch for single gas dive', () => {
        const { gasSwitches } = ProfileChartDataFactory.create(profile.slice(0, 2), []);

        expect(gasSwitches).toEqual([]);
    });

    it('keeps bounded count of ceilings including the deepest one in time order', () => {
        const source = ceilingsOf(10000, second => second === 7001 ? 12.345 : 3);

        const { ceilings } = ProfileChartDataFactory.create(profile, source);

        expect(ceilings.length).toBeLessThanOrEqual(maxCeilingSamples);
        expect(ceilings).toContainEqual({ second: 7001, depth: 12.35 });
        const seconds = ceilings.map(c => c.second);
        expect(seconds).toEqual([...seconds].sort((a, b) => a - b));
    });

    it('keeps only the ends of a straight ceiling line', () => {
        const { ceilings } = ProfileChartDataFactory.create(profile, ceilingsOf(100, second => second));

        expect(ceilings).toEqual([{ second: 0, depth: 0 }, { second: 99, depth: 99 }]);
    });

    // equal time slots would lose the onset of the ceiling, which is short compared to the long decompression
    it('follows the shape of the ceiling of a long dive', () => {
        const depthAt = (second: number): number => {
            const loading = 25 * (1 - Math.exp(-(second - 300) / 2000));
            const offGassing = 25 * Math.exp(-(second - 18000) / 30000);
            return second < 300 ? 0 : Math.min(loading, offGassing);
        };
        const source = ceilingsOf(100000, depthAt);

        const { ceilings } = ProfileChartDataFactory.create(profile, source);

        expect(ceilings.length).toBeLessThanOrEqual(maxCeilingSamples);
        const errors = source.map(c => Math.abs(c.depth - interpolate(ceilings, c.time)));
        const largest = errors.reduce((max, error) => Math.max(max, error), 0);
        expect(largest).toBeLessThan(0.5);
    });

    it('has no ceilings, when the ceiling never leaves surface', () => {
        const { ceilings } = ProfileChartDataFactory.create(profile, ceilingsOf(500, () => 0));

        expect(ceilings).toEqual([]);
    });
});
