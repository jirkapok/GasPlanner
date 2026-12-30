import { planDive } from './planDive';
import { PlanDiveInput } from './planDiveInput';

describe('plan_dive deco gas warnings', () => {
    const nitroxDeco: PlanDiveInput = {
        depth: 40, bottomTime: 40,
        tanks: [{ size: 24, startPressure: 230, o2: 28 }, { size: 11, startPressure: 200, o2: 100 }]
    };
    const oxygenWarnings = (options: PlanDiveInput['options']) => planDive({ ...nitroxDeco, options }).events
        .filter(e => e.type === 'highPpO2' && e.depth < 40);

    it.each([4, 10])('reports oxygen breathed too deep with stops %i m apart', decoStopDistance => {
        const warnings = oxygenWarnings({ decoStopDistance });
        expect(warnings.length).toBeGreaterThan(0);
        expect(warnings[0].depth).toBeGreaterThan(6);
        expect(warnings[0].runtime).toBeGreaterThan(40);
        expect(warnings[0].message).toContain('high partial pressure of oxygen');
    });

    it.each(['fresh', 'brackish', 'salt'] as const)('doesn\'t report the default stops in %s water', salinity => {
        expect(oxygenWarnings({ salinity })).toEqual([]);
    });
});
