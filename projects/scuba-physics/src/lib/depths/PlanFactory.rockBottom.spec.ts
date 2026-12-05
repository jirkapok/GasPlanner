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

        it('Invalid custom time equals default', () => {
            const invalid = emergencyAscent(levelEnd + 100);
            const expected = emergencyAscent();
            expect(invalid.length).toBe(expected.length);
            expect(invalid[0].startDepth).toBe(expected[0].startDepth);
        });
    });
});
