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

const calculate = (plan: Segments, gases: Gases, options: Options, isRebreather = false): Calculated => {
    const algorithm = new BuhlmannAlgorithm();
    const profile = algorithm.decompression(AlgorithmParams.forMultilevelDive(plan, gases, options,
        OptionExtensions.openCircuit(options))).segments;
    const statistics = algorithm.decompressionStatistics(
        AlgorithmParams.forMultilevelDive(Segments.fromCollection(profile), gases, options,
            OptionExtensions.openCircuit(options)));
    const userCount = plan.length;
    const facts = DiveFactsFactory.fromProfile(profile, userCount, statistics.ceilings, options, isRebreather);
    return { facts, profile, userCount };
};

/** Whole generated ascent: stops and ascent segments */
const generatedTotal = (c: Calculated): number => c.profile.slice(c.userCount)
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

    it('no-deco dive with deco gas switch: not deco, decoTime 0', () => {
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

        it('safety stop never: decoTime is the whole ascent including ascent segments', () => {
            const result = calculate(plan(), airOnly, createOptions(SafetyStop.never));
            expect(result.facts.decoTime).toBe(generatedTotal(result));
        });

        it.each([SafetyStop.always, SafetyStop.auto])('safety stop %s: 180 s subtracted', (safetyStop) => {
            const result = calculate(plan(), airOnly, createOptions(safetyStop));
            expect(result.facts.decoTime).toBe(generatedTotal(result) - Time.safetyStopDuration);
        });
    });

    it('all gases breathed in the profile, each once in first breathed order', () => {
        const gases = new Gases();
        gases.add(StandardGases.air);
        gases.add(StandardGases.ean50);
        gases.add(StandardGases.ean32);
        const result = calculate(singleLevel(40, 25), gases, createOptions(SafetyStop.never));
        expect(result.facts.gases).toEqual([
            { fO2: StandardGases.air.fO2, fHe: 0 },
            { fO2: 0.32, fHe: 0 },
            { fO2: 0.5, fHe: 0 }
        ]);
    });

    it('rebreather flag is passed to facts', () => {
        const result = calculate(singleLevel(18, 20), airOnly, createOptions(SafetyStop.always), true);
        expect(result.facts.isRebreather).toBe(true);
    });
});
