import { EventType, PlanningTasks, SafetyStop, Salinity, Segments, Tank } from 'scuba-physics';
import { planDive } from './planDive';
import { appReference } from './planDive.testing';
import { PlanDiveInput } from './planDiveInput';
import { disclaimer, summaryText } from './planDiveResult';

describe('planDive', () => {
    const air18m20min: PlanDiveInput = { depth: 18, bottomTime: 20, tanks: [{ size: 15, startPressure: 200, o2: 21 }] };

    it('no deco air dive matches the app', () => {
        const result = planDive(air18m20min);
        const app = appReference(air18m20min);
        expect(result.noDecoDive).toBe(true);
        expect(result.errors).toEqual([]);
        expect(result.runtime).toBeCloseTo(app.runtime, 1);
        expect(result.tanks[0].endPressure).toBeCloseTo(app.endPressures[0], 1);
    });

    // values shown by the planner for its default dive, see planner.service.spec.ts "Successfully calculates 30m for 15 minutes"
    it('default dive of the app has the values shown by the app', () => {
        const result = planDive({
            depth: 30,
            bottomTime: 12,
            tanks: [{ size: 15, startPressure: 200, o2: 21 }],
            options: {
                ascentSpeed6m: 10, ascentSpeed50percTo6m: 10, ascentSpeed50perc: 10, descentSpeed: 20,
                problemSolvingDuration: 2, safetyStop: 'always'
            }
        });
        expect(result.noDecoLimit).toBe(13);
        expect(result.timeToSurface).toBe(8);
        expect(result.tanks[0].endPressure).toBe(117);
        expect(result.tanks[0].reservePressure).toBe(77);
        expect(result.otu).toBe(8);
        expect(result.cns).toBe(3);
    });

    it('nitrox deco dive with deco gas matches the app stops', () => {
        const input: PlanDiveInput = {
            depth: 40, bottomTime: 35,
            tanks: [{ size: 24, startPressure: 200, o2: 28 }, { size: 11, startPressure: 200, o2: 50 }]
        };
        const result = planDive(input);
        const app = appReference(input);
        expect(result.noDecoDive).toBe(false);
        expect(result.decoStops).toEqual(app.stops.map(s => ({ ...s, duration: round(s.duration) })));
        expect(result.decoStops.some(s => s.gas === 'EAN50')).toBe(true);
        expect(result.tanks[1].endPressure).toBeCloseTo(app.endPressures[1], 1);
    });

    it('trimix deco dive matches the app', () => {
        const input: PlanDiveInput = {
            depth: 60, bottomTime: 20,
            tanks: [{ size: 24, startPressure: 200, o2: 18, he: 45 }, { size: 11, startPressure: 200, o2: 50 }]
        };
        const result = planDive(input);
        const app = appReference(input);
        expect(result.errors).toEqual([]);
        expect(result.decoStops).toEqual(app.stops.map(s => ({ ...s, duration: round(s.duration) })));
        expect(result.runtime).toBeCloseTo(app.runtime, 1);
        expect(result.cns).toBe(Math.round(app.cns));
        expect(result.otu).toBe(Math.round(app.otu));
        expect(result.tanks[0].gas).toBe('Trimix 18/45');
    });

    it('uses app defaults for a new dive', () => {
        const defaults = planDive(air18m20min);
        const explicit = planDive({
            ...air18m20min,
            options: {
                gfLow: 40, gfHigh: 85, salinity: 'fresh', altitude: 0, safetyStop: 'auto',
                ascentSpeed50perc: 9, ascentSpeed50percTo6m: 3, ascentSpeed6m: 3, descentSpeed: 18
            },
            diver: { rmv: 20, stressRmv: 30 }
        });
        expect(defaults).toEqual(explicit);
    });

    const allOptions: PlanDiveInput['options'] = {
        gfLow: 30, gfHigh: 70, salinity: 'salt', altitude: 300, maxPpO2: 1.2, maxDecoPpO2: 1.5,
        ascentSpeed50perc: 8, ascentSpeed50percTo6m: 5, ascentSpeed6m: 2, descentSpeed: 15,
        lastStopDepth: 6, safetyStop: 'never', gasSwitchDuration: 3, problemSolvingDuration: 2
    };

    // values written independently on the mapping in planDive, to catch wrongly mapped option
    it('passes all options to the calculation', () => {
        const calculateDecompression = vi.spyOn(PlanningTasks, 'calculateDecompression');
        planDive({ ...air18m20min, options: allOptions });
        const options = calculateDecompression.mock.calls[0][0].options;
        expect(options).toEqual(expect.objectContaining({
            gfLow: 0.3, gfHigh: 0.7, salinity: Salinity.salt, altitude: 300, maxPpO2: 1.2, maxDecoPpO2: 1.5,
            ascentSpeed50perc: 8, ascentSpeed50percTo6m: 5, ascentSpeed6m: 2, descentSpeed: 15,
            lastStopDepth: 6, safetyStop: SafetyStop.never, gasSwitchDuration: 3, problemSolvingDuration: 2
        }));
    });

    it('deco dive with all options matches the app', () => {
        const input: PlanDiveInput = {
            depth: 40, bottomTime: 30, options: allOptions,
            tanks: [{ size: 24, startPressure: 200, o2: 28 }, { size: 11, startPressure: 200, o2: 50 }]
        };
        const result = planDive(input);
        const app = appReference(input);
        expect(result.decoStops).toEqual(app.stops.map(s => ({ ...s, duration: round(s.duration) })));
        expect(result.runtime).toBeCloseTo(app.runtime, 1);
        expect(result.tanks[0].endPressure).toBeCloseTo(app.endPressures[0], 1);
    });

    it('salt water changes the plan', () => {
        const fresh = planDive({ ...air18m20min, depth: 40 });
        const salt = planDive({ ...air18m20min, depth: 40, options: { salinity: 'salt' } });
        expect(salt.noDecoLimit).toBeLessThan(fresh.noDecoLimit ?? 0);
    });

    // tissues stop loading in shallow depths, the algorithm returns infinite no decompression limit
    it('shallow dive has no decompression limit', () => {
        const result = planDive({ depth: 5, bottomTime: 60, tanks: [{ size: 15, startPressure: 200, o2: 21 }] });
        expect(result.noDecoLimit).toBeNull();
        expect(result.noDecoDive).toBe(true);
        expect(summaryText(result)).toContain('No decompression dive, no decompression limit at this depth.');
    });

    // the app doesn't show the limit from 1000 minutes, see DiveResults.ndlValid
    it('very long decompression limit is reported as no limit', () => {
        const diveInfo = PlanningTasks.diveInfo.bind(PlanningTasks);
        vi.spyOn(PlanningTasks, 'diveInfo').mockImplementation(task => ({ ...diveInfo(task), noDeco: 1400 }));
        const result = planDive(air18m20min);
        expect(result.noDecoLimit).toBeNull();
        expect(result.noDecoDive).toBe(true);
    });

    // the app shows the same issue and no results, see Plan.notEnoughTime
    it('bottom time shorter than descent is rejected', () => {
        const result = planDive({ ...air18m20min, depth: 40, bottomTime: 1 });
        expect(result.errors).toEqual([
            'Not enough time to realize the dive (duration needs to be at least 3 min)! Set longer planned dive time.'
        ]);
        expect(result.tanks).toEqual([]);
        expect(result.disclaimer).toBe(disclaimer);
    });

    it('bottom time just longer than descent plans the dive', () => {
        const result = planDive({ ...air18m20min, depth: 40, bottomTime: 3 });
        expect(result.errors).toEqual([]);
        expect(result.runtime).toBeGreaterThan(3);
    });

    it('reports tanks without reserve', () => {
        const result = planDive({ depth: 60, bottomTime: 40, tanks: [{ size: 10, startPressure: 200, o2: 21 }] });
        expect(result.tanks[0].hasReserve).toBe(false);
        expect(result.tanks[0].endPressure).toBeGreaterThanOrEqual(0);
    });

    // validated open circuit input can't produce an algorithm error, the profile errors come only from invalid plans
    it('returns algorithm errors instead of throwing', () => {
        vi.spyOn(PlanningTasks, 'calculateDecompression').mockReturnValue({
            diveId: 1,
            profile: {
                segments: [], finalTissues: [],
                errors: [{ timeStamp: 0, depth: 0, type: EventType.error, message: 'At least one bottom gas has to be defined.' }]
            }
        });
        const result = planDive(air18m20min);
        expect(result.errors).toEqual(['At least one bottom gas has to be defined.']);
        expect(result.tanks).toEqual([]);
        expect(result.disclaimer).toBe(disclaimer);
    });

    it('reports hypoxic gas event', () => {
        const result = planDive({ depth: 30, bottomTime: 10, tanks: [{ size: 15, startPressure: 200, o2: 10, he: 70 }] });
        expect(result.events.some(e => e.type === 'lowPpO2')).toBe(true);
        expect(result.events.find(e => e.type === 'lowPpO2')?.message).toContain('hypoxia');
    });

    it('carries the disclaimer', () => {
        expect(planDive(air18m20min).disclaimer).toBe(disclaimer);
    });

    it('summary text ends with the disclaimer', () => {
        const text = summaryText(planDive(air18m20min));
        expect(text).toContain('Runtime');
        expect(text.trimEnd().endsWith(disclaimer)).toBe(true);
    });

    describe('multilevel dive', () => {
        const air = [{ size: 24, startPressure: 200, o2: 21 }];
        const stay = (depth: number, duration: number) => ({ startDepth: depth, endDepth: depth, duration });
        const twoLevels: PlanDiveInput = { tanks: air, segments: [stay(30, 20), stay(15, 20)] };

        it('plans two levels with the added travel', () => {
            const rows = planDive(twoLevels).segments.map(s => [s.startDepth, s.endDepth, s.duration, s.added]);
            expect(rows).toEqual([[0, 30, 1.7, true], [30, 30, 18.3, false], [30, 15, 1.7, true], [15, 15, 18.3, false]]);
        });

        it('multilevel dive matches the app', () => {
            const tank = new Tank(24, 200, 21);
            tank.id = 1;
            const rows = new Segments();
            rows.add(30, tank, 102);
            rows.add(30, tank, 1098);
            rows.add(15, tank, 102);
            rows.add(15, tank, 1098);

            const result = planDive(twoLevels);
            const app = appReference(twoLevels, rows);
            expect(result.errors).toEqual([]);
            expect(result.decoStops).toEqual(app.stops.map(s => ({ ...s, duration: round(s.duration) })));
            expect(result.runtime).toBeCloseTo(app.runtime, 1);
            expect(result.cns).toBe(Math.round(app.cns));
            expect(result.otu).toBe(Math.round(app.otu));
            expect(result.tanks[0].endPressure).toBeCloseTo(app.endPressures[0], 1);
        });

        it('single level segments equal depth and bottom time', () => {
            const rows = planDive({ tanks: air, segments: [stay(30, 20)] });
            const simple = planDive({ tanks: air, depth: 30, bottomTime: 20 });
            expect({ ...rows, segments: [] }).toEqual({ ...simple, segments: [] });
        });

        it('reports a row shorter than its travel', () => {
            expect(planDive({ tanks: air, segments: [stay(30, 1)] }).errors)
                .toEqual([expect.stringContaining('segments.0.duration: Must be longer than 1.7 min')]);
        });

        it.each([
            [[stay(30, 10), stay(0, 5), stay(20, 10)]],
            [[stay(30, 10), stay(0, 5)]]
        ])('doesn\'t fail on a return to the surface %#', segments => {
            const result = planDive({ tanks: air, segments });
            expect(result.errors.length > 0 || result.runtime > 0).toBe(true);
        });

        it('doesn\'t report user rows as deco stops', () => {
            const result = planDive({ tanks: air, segments: [stay(30, 20), stay(6, 10)] });
            const planned = result.segments.reduce((sum, s) => sum + s.duration, 0);
            const stops = result.decoStops.reduce((sum, s) => sum + s.duration, 0);
            expect(planned).toBeCloseTo(30, 1);
            expect(planned + stops).toBeLessThanOrEqual(result.runtime + 0.5);
        });

        it('multilevel dive without ceiling is no deco', () => {
            expect(planDive({ tanks: air, segments: [stay(18, 20), stay(9, 20)] }).noDecoDive).toBe(true);
        });
    });

    const round = (value: number): number => Math.round(value * 10) / 10;
});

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
