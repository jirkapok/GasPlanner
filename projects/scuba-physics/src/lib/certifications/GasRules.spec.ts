import { GasRules } from './GasRules';
import { ViolationKind } from './Certification';
import { air, ean32, ean36, trimix2135, triox3030 } from './CertificationFixtures.testing';

describe('GasRules', () => {
    it('undefined limits allow any gas', () => {
        expect(GasRules.allowed({}, trimix2135)).toBe(true);
    });

    it('equal to maxO2 is allowed, above is maxO2', () => {
        expect(GasRules.firstViolation({ maxO2: 0.32 }, ean32)).toBeUndefined();
        expect(GasRules.firstViolation({ maxO2: 0.32 }, ean36)).toBe(ViolationKind.maxO2);
    });

    it('air (0.209) passes minO2 0.21 within tolerance', () => {
        expect(GasRules.allowed({ minO2: 0.21 }, air)).toBe(true);
    });

    it('below minO2 is minO2', () => {
        expect(GasRules.firstViolation({ minO2: 0.21 }, { fO2: 0.18, fHe: 0.45 })).toBe(ViolationKind.minO2);
    });

    it('helium not allowed wins over other kinds', () => {
        expect(GasRules.firstViolation({ heliumAllowed: false, maxO2: 0.2 }, trimix2135)).toBe(ViolationKind.helium);
    });

    it('He equal to maxHe is allowed, above is maxHe', () => {
        expect(GasRules.firstViolation({ maxHe: 0.3 }, triox3030)).toBeUndefined();
        expect(GasRules.firstViolation({ maxHe: 0.3 }, trimix2135)).toBe(ViolationKind.maxHe);
    });

    it('mostPermissive takes the widest gas limits, undefined dominates', () => {
        const result = GasRules.mostPermissive([
            { maxO2: 0.21, heliumAllowed: false, minO2: 0.21 },
            { maxO2: 0.32, heliumAllowed: false, minO2: 0.18 }
        ]);
        expect(result).toEqual({ maxO2: 0.32, minO2: 0.18, heliumAllowed: false });
        expect(GasRules.mostPermissive([{ maxO2: 0.21 }, {}])).toEqual({});
    });

    it('mostPermissive of no limits is unbounded', () => {
        expect(GasRules.mostPermissive([])).toEqual({});
    });
});
