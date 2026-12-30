import fixtures from '../../fixtures/shareUrls.json';
import { planDive } from './planDive';
import { PlanDiveInput } from './planDiveInput';
import { PlanDiveResult, summaryText } from './planDiveResult';

describe('plan_dive share link', () => {
    const base = { depth: 30, bottomTime: 20, tanks: [{ size: 15, startPressure: 200, o2: 21 }] };
    const plan = (extra: Partial<PlanDiveInput>): PlanDiveResult => planDive({ ...base, ...extra });

    it('links a simple dive to the simple view', () => {
        const result = plan({});
        expect(result.shareUrl).toMatch(/^https:\/\/dugong\.online\/\?t=.*&ao=0,0$/);
        expect(result.shareUrlReasons).toEqual([]);
        expect(summaryText(result)).toContain(`Open in Dugong: ${result.shareUrl}`);
    });

    it.each([
        ['deco tank', { tanks: [...base.tanks, { size: 11, startPressure: 200, o2: 50 }] }],
        ['helium', { tanks: [{ size: 15, startPressure: 200, o2: 21, he: 35 }] }],
        ['hypoxic nitrox', { tanks: [{ size: 15, startPressure: 200, o2: 18 }] }]
    ])('links %s to the complex view', (_, extra) => {
        expect(plan(extra).shareUrl).toMatch(/&ao=1,0$/);
    });

    it.each<[string, Partial<PlanDiveInput>]>([
        ['gas switch', { options: { gasSwitchDuration: 11 } }],
        ['gradient', { options: { gfHigh: 110 } }],
        ['stress RMV', { diver: { rmv: 61 } }],
        ['pressure', { tanks: [{ size: 15, startPressure: 200.5, o2: 21 }] }],
        ['depth', { depth: 30.5 }],
        ['speed', { options: { descentSpeed: 17.5 } }],
        ['altitude', { options: { altitude: 100.5 } }],
        ['last stop', { options: { lastStopDepth: 4.5 } }],
        ['tank size', { tanks: [{ size: 11.15, startPressure: 200, o2: 21 }] }],
        ['RMV', { diver: { rmv: 18.406 } }],
        ['maximum narcotic depth', { options: { maxEND: 30.5 } }],
        ['deco stop distance', { options: { decoStopDistance: 2.5 } }]
    ])('has no link for %s', (name, extra) => {
        const result = plan(extra);
        expect(result.shareUrl).toBeUndefined();
        expect(result.shareUrlReasons.join(' ').toLowerCase()).toContain(name.toLowerCase());
        expect(summaryText(result)).toContain('No link to the application');
    });

    it('links a plan of one segment to the complex view', () => {
        const result = planDive({ tanks: base.tanks, segments: [{ startDepth: 0, endDepth: 10, duration: 20 }] });
        expect(result.errors).toEqual([]);
        expect(result.shareUrl).toMatch(/&ao=1,0$/);
    });

    it('has no link for a dive, which can\'t be planned', () => {
        const result = plan({ depth: 40, bottomTime: 1 });
        expect(result.shareUrl).toBeUndefined();
        expect(result.shareUrlReasons).toEqual([]);
    });

    it('links a dive with RMV, whose default stress RMV carries float noise', () => {
        const result = plan({ diver: { rmv: 13.3 } });
        expect(result.shareUrlReasons).toEqual([]);
        expect(result.shareUrl).toBeDefined();
    });

    it('links a descent slower than the descent speed to the complex view', () => {
        const segments = [{ startDepth: 0, endDepth: 30, duration: 10 }, { startDepth: 30, endDepth: 30, duration: 20 }];
        expect(planDive({ tanks: base.tanks, segments }).shareUrl).toMatch(/&ao=1,0$/);
    });

    it('doesn\'t list rounding leftover of the last segment as deco stop', () => {
        const segments = [{ startDepth: 24, endDepth: 24, duration: 16.1 }, { startDepth: 12, endDepth: 12, duration: 8.3 }];
        const result = planDive({ tanks: [{ size: 24, startPressure: 200, o2: 21 }], segments });
        expect(result.errors).toEqual([]);
        expect(result.decoStops.filter(s => s.duration === 0)).toEqual([]);
    });

    it.each(fixtures)('creates the link checked by the application: $name', fixture => {
        expect(planDive(fixture.input as PlanDiveInput).shareUrl).toBe(fixture.url);
    });
});
