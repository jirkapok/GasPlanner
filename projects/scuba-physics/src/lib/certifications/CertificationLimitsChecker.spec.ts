import { CertificationLimitsChecker, DiveFacts } from './CertificationLimitsChecker';
import { ViolationKind } from './Certification';
import {
    Fixtures, air, ean25, ean32, ean36, ean50, oxygen, trimix2135, triox3030, minutes
} from './CertificationFixtures.testing';

const facts = (overrides: Partial<DiveFacts>): DiveFacts => ({
    maxDepth: 20, isDeco: false, decoTime: 0, bottomGases: [air], decoGases: [], ...overrides
});

describe('CertificationLimitsChecker - covering cert', () => {
    it('empty certs returns empty result', () => {
        const result = CertificationLimitsChecker.check([], facts({ maxDepth: 100 }));
        expect(result).toEqual({ violations: [] });
    });

    it('E1: tdi.deco covers, deco gases pooled from tdi.advean', () => {
        const result = CertificationLimitsChecker.check([Fixtures.tdiAdvEan, Fixtures.tdiDeco], facts({
            maxDepth: 42, isDeco: true, decoTime: minutes(25), bottomGases: [ean25], decoGases: [ean50, oxygen]
        }));
        expect(result.coveredBy).toBe(Fixtures.tdiDeco);
        expect(result.violations).toEqual([]);
    });

    it('E5: gue.rec2 covers triox no-stop dive', () => {
        const result = CertificationLimitsChecker.check([Fixtures.gueRec2, Fixtures.tdiDeco], facts({
            maxDepth: 28, bottomGases: [triox3030]
        }));
        expect(result.coveredBy).toBe(Fixtures.gueRec2);
    });

    it('E7: tec40 with deco gas uses 15 min limit', () => {
        const result = CertificationLimitsChecker.check([Fixtures.padiTec40], facts({
            maxDepth: 39, isDeco: true, decoTime: minutes(12), decoGases: [ean50]
        }));
        expect(result.coveredBy).toBe(Fixtures.padiTec40);
    });

    it('E9: bottom gas pooled from gas-only cert', () => {
        const result = CertificationLimitsChecker.check([Fixtures.ssiAow, Fixtures.ssiEan], facts({
            maxDepth: 30, bottomGases: [ean32]
        }));
        expect(result.coveredBy).toBe(Fixtures.ssiAow);
    });

    it('depth equal to limit is covered, rounded imperial 100 ft (30.48 m) too', () => {
        expect(CertificationLimitsChecker.check([Fixtures.ssiAow], facts({ maxDepth: 30 })).coveredBy)
            .toBe(Fixtures.ssiAow);
        expect(CertificationLimitsChecker.check([Fixtures.ssiAow], facts({ maxDepth: 30.48 })).coveredBy)
            .toBe(Fixtures.ssiAow);
    });

    it('deco time equal to limit is covered', () => {
        const result = CertificationLimitsChecker.check([Fixtures.padiTec40], facts({
            maxDepth: 39, isDeco: true, decoTime: minutes(10)
        }));
        expect(result.coveredBy).toBe(Fixtures.padiTec40);
    });

    it('undefined limit never violates', () => {
        const result = CertificationLimitsChecker.check([Fixtures.padiOw], facts({ maxDepth: 18, bottomGases: [ean50] }));
        expect(result.coveredBy).toBe(Fixtures.padiOw);
    });

    it('not covered when depth exceeded', () => {
        const result = CertificationLimitsChecker.check([Fixtures.padiOw], facts({ maxDepth: 19 }));
        expect(result.coveredBy).toBeUndefined();
        expect(result.violations.length).toBeGreaterThan(0);
    });
});

describe('CertificationLimitsChecker - reporting', () => {
    const e1Plan = facts({
        maxDepth: 42, isDeco: true, decoTime: minutes(25), bottomGases: [ean25], decoGases: [ean50, oxygen]
    });

    it('E2: deco gases allowed by no cert are reported, closest has no own violations', () => {
        const result = CertificationLimitsChecker.check([Fixtures.tdiDeco], e1Plan);
        expect(result.coveredBy).toBeUndefined();
        expect(result.closest).toBe(Fixtures.tdiDeco);
        expect(result.violations).toEqual([
            { kind: ViolationKind.decoGas, gas: ean50 },
            { kind: ViolationKind.decoGas, gas: oxygen }
        ]);
    });

    it('E3: depth and deco reported against tdi.advean', () => {
        const result = CertificationLimitsChecker.check([Fixtures.tdiAdvEan], e1Plan);
        expect(result.closest).toBe(Fixtures.tdiAdvEan);
        expect(result.violations).toEqual([
            { kind: ViolationKind.maxDepth, limit: 40, actual: 42 },
            { kind: ViolationKind.decoNotAllowed }
        ]);
    });

    it('E4: helium from a non-covering dive cert is never borrowed', () => {
        const result = CertificationLimitsChecker.check([Fixtures.gueRec2, Fixtures.tdiAdvEan, Fixtures.tdiDeco], facts({
            maxDepth: 45, isDeco: true, decoTime: minutes(20), bottomGases: [trimix2135], decoGases: [ean50]
        }));
        expect(result.closest).toBe(Fixtures.tdiDeco);
        expect(result.violations).toEqual([{ kind: ViolationKind.helium, gas: trimix2135 }]);
    });

    it('E6: tec40 back gas only uses 10 min limit', () => {
        const result = CertificationLimitsChecker.check([Fixtures.padiTec40], facts({
            maxDepth: 39, isDeco: true, decoTime: minutes(12)
        }));
        expect(result.violations).toEqual([{ kind: ViolationKind.maxDecoTime, limit: minutes(10), actual: minutes(12) }]);
    });

    it('E8: gas-only cert never covers and is never closest', () => {
        const result = CertificationLimitsChecker.check([Fixtures.padiOw, Fixtures.padiEan], facts({
            maxDepth: 35, bottomGases: [ean32]
        }));
        expect(result.closest).toBe(Fixtures.padiOw);
        expect(result.violations).toEqual([{ kind: ViolationKind.maxDepth, limit: 18, actual: 35 }]);
    });

    it('E10: only gas-only certs selected', () => {
        const result = CertificationLimitsChecker.check([Fixtures.padiEan], facts({ bottomGases: [ean32] }));
        expect(result.closest).toBeUndefined();
        expect(result.violations).toEqual([{ kind: ViolationKind.noDiveCert }]);
    });

    it('E10 + deco gas: noDiveCert followed by decoGas', () => {
        const result = CertificationLimitsChecker.check([Fixtures.padiEan], facts({ decoGases: [oxygen] }));
        expect(result.violations).toEqual([
            { kind: ViolationKind.noDiveCert },
            { kind: ViolationKind.decoGas, gas: oxygen }
        ]);
    });

    it('E11: bottom gas limit is the most permissive across C and gas-only certs', () => {
        const result = CertificationLimitsChecker.check([Fixtures.ssiAow, Fixtures.ssiEan], facts({
            maxDepth: 30, bottomGases: [ean36]
        }));
        expect(result.closest).toBe(Fixtures.ssiAow);
        expect(result.violations).toEqual([{ kind: ViolationKind.maxO2, limit: 0.32, actual: 0.36, gas: ean36 }]);
    });

    it('closest: fewest violations wins over level', () => {
        // padiOw: depth only (1). tdiAdvEan (higher level): depth + minO2 (2)
        const result = CertificationLimitsChecker.check([Fixtures.padiOw, Fixtures.tdiAdvEan], facts({
            maxDepth: 42, bottomGases: [{ fO2: 0.18, fHe: 0 }]
        }));
        expect(result.closest).toBe(Fixtures.padiOw);
        expect(result.violations.length).toBe(1);
    });

    it('closest: tie broken by highest level', () => {
        // both exceed depth only: padiOw level 1, ssiAow level 2
        const result = CertificationLimitsChecker.check([Fixtures.padiOw, Fixtures.ssiAow], facts({ maxDepth: 35 }));
        expect(result.closest).toBe(Fixtures.ssiAow);
    });

    it('closest: equal level tie broken by input order', () => {
        const otherLevel2 = { ...Fixtures.gueRec2, id: 'x.rec2' };
        const result = CertificationLimitsChecker.check([Fixtures.gueRec2, otherLevel2], facts({ maxDepth: 35 }));
        expect(result.closest).toBe(Fixtures.gueRec2);
    });

    it('decoGas violations do not affect closest selection', () => {
        // both exceed depth only and are level 2; oxygen is allowed by neither (maxO2 0.21 / 0.32)
        const result = CertificationLimitsChecker.check([Fixtures.ssiAow, Fixtures.gueRec2], facts({
            maxDepth: 35, decoGases: [oxygen]
        }));
        expect(result.closest).toBe(Fixtures.ssiAow);
        expect(result.violations.map(v => v.kind)).toEqual([ViolationKind.maxDepth, ViolationKind.decoGas]);
    });
});
