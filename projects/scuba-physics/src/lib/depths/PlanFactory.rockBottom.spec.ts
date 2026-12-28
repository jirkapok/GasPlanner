import { PlanFactory } from './PlanFactory';
import { Segment } from './Segments';
import { Tank } from '../consumption/Tanks';
import { OptionExtensions } from '../algorithm/Options.testing';
import { OpenCircuitBreathing } from '../ccr/BreathingModel';
import { DepthConverterFactory } from '../physics/depth-converter';
import { Salinity } from '../physics/pressure-converter';
import { Time } from '../physics/Time';

describe('Plan factory - Rock bottom time', () => {
    const options = OptionExtensions.createOptions(1, 1, 1.4, 1.6, Salinity.fresh);
    const depthConverter = new DepthConverterFactory(options).create();
    const breathing = new OpenCircuitBreathing(depthConverter);
    const tank = new Tank(15, 200, 21);
    // 30 m, 12 min. incl. descent, then 29 m for 20 min.
    const segments = PlanFactory.createPlan(30, 12, tank, options);
    segments.add(29, tank, Time.oneMinute * 20);
    const plan = segments.items;
    const deepestEnd = Time.oneMinute * 12;
    const levelEnd = plan.reduce((sum, s) => sum + s.duration, 0);

    const emergencyAscent = (rockBottomTime?: number): Segment[] =>
        PlanFactory.emergencyAscent(plan, options, [tank], breathing, undefined, rockBottomTime);

    describe('Validation', () => {
        it('Zero is not valid custom time (deepest point)', () => {
            expect(PlanFactory.isValidRockBottomTime(plan, 0)).toBe(false);
        });

        it('Time within the dive is valid', () => {
            expect(PlanFactory.isValidRockBottomTime(plan, levelEnd)).toBe(true);
        });

        it('Time after the dive is not valid', () => {
            expect(PlanFactory.isValidRockBottomTime(plan, levelEnd + 1)).toBe(false);
        });
    });

    describe('Start', () => {
        it('Default is end of the deepest part', () => {
            expect(PlanFactory.rockBottomStart(plan)).toBe(deepestEnd);
        });

        it('Valid custom time is used', () => {
            expect(PlanFactory.rockBottomStart(plan, levelEnd)).toBe(levelEnd);
        });

        it('Invalid custom time falls back to deepest part', () => {
            expect(PlanFactory.rockBottomStart(plan, levelEnd + 100)).toBe(deepestEnd);
        });
    });

    describe('Emergency ascent', () => {
        it('Default starts problem solving at the deepest point', () => {
            const ascent = emergencyAscent();
            expect(ascent[0].startDepth).toBe(30);
            expect(ascent[0].endDepth).toBe(30);
        });

        it('Custom time starts problem solving at its depth', () => {
            const ascent = emergencyAscent(levelEnd);
            expect(ascent[0].startDepth).toBe(29);
            expect(ascent[0].endDepth).toBe(29);
            expect(ascent[0].duration).toBe(options.problemSolvingDuration * Time.oneMinute);
        });

        it('Custom time inside segment starts at interpolated depth', () => {
            const ascent = emergencyAscent(deepestEnd + Time.oneMinute * 10);
            expect(ascent[0].startDepth).toBeCloseTo(29.5, 6);
        });

        it('Custom time inside segment follows rest of the segment', () => {
            const ascent = emergencyAscent(deepestEnd + Time.oneMinute * 10);
            const rest = ascent[1];
            expect(rest.startDepth).toBeCloseTo(29.5, 6);
            expect(rest.endDepth).toBe(29);
            expect(rest.duration).toBe(Time.oneMinute * 10);
            expect(rest.tank).toBe(tank);
        });

        it('Custom time inside segment produces continuous profile', () => {
            const ascent = emergencyAscent(deepestEnd + Time.oneMinute * 10);

            for (let index = 1; index < ascent.length; index++) {
                expect(ascent[index].startDepth).toBeCloseTo(ascent[index - 1].endDepth, 6);
            }
        });

        it('Custom time before deepest point does not follow later descent', () => {
            const stepped = PlanFactory.createPlan(20, 10, tank, options);
            stepped.add(40, tank, Time.oneMinute * 5);
            const issue = Time.oneMinute * 10;
            const ascent = PlanFactory.emergencyAscent(stepped.items, options, [tank], breathing, undefined, issue);
            const deepestInAscent = Math.max(...ascent.map(s => Math.max(s.startDepth, s.endDepth)));
            expect(deepestInAscent).toBeLessThanOrEqual(20);
        });

        it('Custom time inside flat level does not continue the bottom time', () => {
            const flat = PlanFactory.createPlan(30, 12, tank, options);
            flat.addFlat(tank, Time.oneMinute * 10);
            const issue = Time.oneMinute * 15;
            const result = PlanFactory.emergencyAscent(flat.items, options, [tank], breathing, undefined, issue);
            const solving = options.problemSolvingDuration * Time.oneMinute;
            expect(result[0].duration).toBe(solving);
            expect(result[1].startDepth).toBeGreaterThan(result[1].endDepth);
        });

        it('Default keeps zero duration user segment after the deepest part', () => {
            const withMarker = PlanFactory.createPlan(30, 12, tank, options);
            withMarker.add(20, tank, Time.oneMinute * 2);
            withMarker.addFlat(tank, 0);
            const result = PlanFactory.emergencyAscent(withMarker.items, options, [tank], breathing);
            expect(result.some(s => s.duration === 0 && s.tank === tank)).toBe(true);
        });

        it('Invalid custom time equals default', () => {
            const invalid = emergencyAscent(levelEnd + 100);
            const expected = emergencyAscent();
            expect(invalid.length).toBe(expected.length);
            expect(invalid[0].startDepth).toBe(expected[0].startDepth);
        });
    });
});
