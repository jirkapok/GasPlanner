import { DiveFactsFactory } from './DiveFactsFactory';
import { BuhlmannAlgorithm } from '../algorithm/BuhlmannAlgorithm';
import { AlgorithmParams } from '../algorithm/BuhlmannAlgorithmParameters';
import { OptionExtensions } from '../algorithm/Options.testing';
import { Options, SafetyStop } from '../algorithm/Options';
import { Gases } from '../gases/Gases';
import { Segment, Segments } from '../depths/Segments';
import { StandardGases } from '../gases/StandardGases';
import { Salinity } from '../physics/pressure-converter';
import { Time } from '../physics/Time';
import { DiveFacts } from './CertificationLimitsChecker';

interface Calculated { facts: DiveFacts; profile: Segment[]; userCount: number }

const calculate = (plan: Segments, gases: Gases, options: Options): Calculated => {
    const algorithm = new BuhlmannAlgorithm();
    const profile = algorithm.decompression(AlgorithmParams.forMultilevelDive(plan, gases, options,
        OptionExtensions.openCircuit(options))).segments;
    const statistics = algorithm.decompressionStatistics(
        AlgorithmParams.forMultilevelDive(Segments.fromCollection(profile), gases, options,
            OptionExtensions.openCircuit(options)));
    const userCount = plan.length;
    return { facts: DiveFactsFactory.fromProfile(profile, userCount, statistics.ceilings, options), profile, userCount };
};

/** Flat stops in generated part, the definition from spec §5.2 before safety stop subtraction */
const generatedStops = (c: Calculated): number => c.profile.slice(c.userCount)
    .filter(s => s.startDepth === s.endDepth && s.endDepth > 0)
    .reduce((sum, s) => sum + s.duration, 0);

const singleLevel = (depth: number, minutes: number, gas = StandardGases.air): Segments => {
    const segments = new Segments();
    segments.add(depth, gas, Time.oneMinute * 2);
    segments.addFlat(gas, Time.oneMinute * minutes);
    return segments;
};

const createOptions = (safetyStop: SafetyStop): Options => {
    const options = OptionExtensions.createOptions(0.4, 0.85, 1.4, 1.6, Salinity.fresh);
    options.safetyStop = safetyStop;
    options.lastStopDepth = 3;
    return options;
};

describe('DiveFactsFactory', () => {
    const airOnly = new Gases();
    airOnly.add(StandardGases.air);

    it('no-deco dive with safety stop: not deco, decoTime 0', () => {
        const result = calculate(singleLevel(18, 20), airOnly, createOptions(SafetyStop.always));
        expect(result.facts.isDeco).toBe(false);
        expect(result.facts.decoTime).toBe(0);
        expect(result.facts.maxDepth).toBe(18);
    });

    it('no-deco dive with deco gas: decoTime 0 even with gas switch hover', () => {
        const gases = new Gases();
        gases.add(StandardGases.air);
        gases.add(StandardGases.ean50);
        const result = calculate(singleLevel(18, 15), gases, createOptions(SafetyStop.always));
        expect(result.facts.isDeco).toBe(false);
        expect(result.facts.decoTime).toBe(0);
    });

    describe('deco dive 40 m / 25 min on air', () => {
        const plan = (): Segments => singleLevel(40, 25);

        it('is deco and has positive deco time', () => {
            const result = calculate(plan(), airOnly, createOptions(SafetyStop.never));
            expect(result.facts.isDeco).toBe(true);
            expect(result.facts.decoTime).toBeGreaterThan(0);
        });

        it('safety stop never: decoTime = all generated flat stops (ascent travel excluded)', () => {
            const result = calculate(plan(), airOnly, createOptions(SafetyStop.never));
            expect(result.facts.decoTime).toBe(generatedStops(result));
        });

        it('safety stop always: 180 s subtracted', () => {
            const result = calculate(plan(), airOnly, createOptions(SafetyStop.always));
            expect(result.facts.decoTime).toBe(generatedStops(result) - Time.safetyStopDuration);
        });

        it('safety stop auto at 40 m subtracts 180 s', () => {
            const result = calculate(plan(), airOnly, createOptions(SafetyStop.auto));
            expect(result.facts.decoTime).toBe(generatedStops(result) - Time.safetyStopDuration);
        });
    });

    it('gas switch time and air breaks are included in deco time', () => {
        const gases = new Gases();
        gases.add(StandardGases.air);
        gases.add(StandardGases.oxygen);
        const options = createOptions(SafetyStop.never);
        options.lastStopDepth = 6;
        options.airBreaks.enabled = true;
        options.airBreaks.oxygenDuration = 20;
        options.airBreaks.bottomGasDuration = 5;
        const result = calculate(singleLevel(50, 30), gases, options);
        expect(result.facts.decoTime).toBe(generatedStops(result));
        expect(result.facts.decoGases).toEqual([{ fO2: 1, fHe: 0 }]);
    });

    it('shallow user-defined level is not counted as deco time', () => {
        const segments = singleLevel(40, 20);
        segments.add(3, StandardGases.air, Time.oneMinute * 4);
        segments.addFlat(StandardGases.air, Time.oneMinute * 10);
        const result = calculate(segments, airOnly, createOptions(SafetyStop.never));
        // the 10 min user level at 3 m is not part of generated stops
        expect(result.facts.decoTime).toBe(generatedStops(result));
    });

    it('bottom vs deco gas classification, same gas in both only counts as bottom', () => {
        const gases = new Gases();
        gases.add(StandardGases.air);
        gases.add(StandardGases.ean50);
        gases.add(StandardGases.ean32); // also used as deco gas from its MOD
        const result = calculate(singleLevel(40, 25), gases, createOptions(SafetyStop.never));
        expect(result.facts.bottomGases).toEqual([{ fO2: StandardGases.air.fO2, fHe: 0 }]);
        expect(result.facts.decoGases).toEqual([{ fO2: 0.32, fHe: 0 }, { fO2: 0.5, fHe: 0 }]);
    });
});
