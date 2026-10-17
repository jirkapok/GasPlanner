import { CertificationLimitsChecker, DiveFacts } from './CertificationLimitsChecker';
import {
    Fixtures, air, ean25, ean32, ean50, oxygen, triox3030, minutes
} from './CertificationFixtures.spec';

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
