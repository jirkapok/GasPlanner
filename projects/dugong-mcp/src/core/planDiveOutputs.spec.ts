import { planDive } from './planDive';
import { PlanDiveInput } from './planDiveInput';
import { summaryText } from './planDiveResult';

describe('planDive chart data', () => {
    const trimix: PlanDiveInput = {
        depth: 45, bottomTime: 25,
        tanks: [{ size: 24, startPressure: 200, o2: 21, he: 35 }, { size: 11, startPressure: 200, o2: 50 }]
    };

    it('describes the calculated profile with the same numbers as the result', () => {
        const result = planDive(trimix);
        const segments = result.chart?.segments ?? [];

        const seconds = segments.reduce((sum, s) => sum + s.seconds, 0);
        expect(seconds / 60).toBeCloseTo(result.runtime, 1);
        expect(Math.max(...segments.map(s => s.endDepth))).toBeCloseTo(result.maxDepth, 1);
        expect(result.chart?.gasSwitches.map(s => s.gas)).toEqual(['EAN50']);
        expect(result.chart?.ceilings.length).toBeGreaterThan(0);
    });

    it('has no ceilings for no decompression dive', () => {
        const result = planDive({ depth: 18, bottomTime: 20, tanks: [{ size: 15, startPressure: 200, o2: 21 }] });

        expect(result.chart?.ceilings).toEqual([]);
    });

    it('is missing for dive, which can\'t be planned', () => {
        const result = planDive({ depth: 60, bottomTime: 1, tanks: [{ size: 15, startPressure: 200, o2: 21 }] });

        expect(result.errors.length).toBeGreaterThan(0);
        expect(result.chart).toBeUndefined();
    });
});

describe('planDive profile table', () => {
    const air30m: PlanDiveInput = { depth: 30, bottomTime: 40, tanks: [{ size: 24, startPressure: 200, o2: 21 }] };

    it('covers the whole calculated profile', () => {
        const result = planDive(air30m);

        const rows = result.profileTable?.split('\n').slice(2) ?? [];
        expect(rows[0]).toMatch(/^\| ↓ \| 30 \|/);
        // over an hour, shown as hours:minutes:seconds
        const minutes = Math.floor(result.runtime) - 60;
        expect(rows.at(-1)).toMatch(new RegExp(`^\\| ↑ \\| 0 \\| [^|]+ \\| 1:${minutes}:\\d\\d \\| Air \\|$`));
    });

    it('is part of the summary text', () => {
        const result = planDive(air30m);

        expect(summaryText(result)).toContain(result.profileTable);
    });

    it('is missing for dive, which can\'t be planned', () => {
        const result = planDive({ ...air30m, depth: 60, bottomTime: 1 });

        expect(result.profileTable).toBeUndefined();
    });
});
