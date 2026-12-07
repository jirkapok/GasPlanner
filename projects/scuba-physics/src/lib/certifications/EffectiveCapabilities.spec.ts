import { EffectiveCapabilities } from './EffectiveCapabilities';
import { CertificationCatalog } from './CertificationCatalog';
import { Certification } from './Certification';

const certs = (...ids: string[]): Certification[] => CertificationCatalog.byIds(ids);

describe('EffectiveCapabilities', () => {
    it('no certs: everything unbounded', () => {
        expect(EffectiveCapabilities.fromCerts([])).toEqual({ decoAllowed: true, heliumAllowed: true });
    });

    it('ssi.ow alone: air only, no helium, 18 m, no deco', () => {
        expect(EffectiveCapabilities.fromCerts(certs('ssi.ow'))).toEqual({
            maxDepth: 18, decoAllowed: false, maxO2: 0.21, heliumAllowed: false
        });
    });

    it('union takes the widest value per field', () => {
        const result = EffectiveCapabilities.fromCerts(certs('ssi.aow', 'ssi.ean40', 'tdi.deco'));
        expect(result.maxDepth).toBe(45);
        expect(result.decoAllowed).toBe(true);
        expect(result.heliumAllowed).toBe(false);
        // tdi.deco has no maxO2 => unbounded
        expect(result.maxO2).toBeUndefined();
    });

    it('undefined limit on any cert dominates (padi.ow hides nothing gas related)', () => {
        const result = EffectiveCapabilities.fromCerts(certs('padi.ow'));
        expect(result.heliumAllowed).toBe(true);
        expect(result.maxO2).toBeUndefined();
        expect(result.minO2).toBeUndefined();
    });

    it('gas-only certs contribute gas capabilities only', () => {
        const result = EffectiveCapabilities.fromCerts(certs('ssi.aow', 'ssi.ean'));
        expect(result.maxO2).toBe(0.32);
        expect(result.maxDepth).toBe(30);
        expect(result.decoAllowed).toBe(false);
    });

    it('only gas-only certs: dive fields unbounded', () => {
        const result = EffectiveCapabilities.fromCerts(certs('padi.ean'));
        expect(result.maxDepth).toBeUndefined();
        expect(result.decoAllowed).toBe(true);
        expect(result.maxO2).toBe(0.4);
    });

    it('allowsGas: O2 range and helium, air passes minO2 0.21', () => {
        const caps = EffectiveCapabilities.fromCerts(certs('tdi.advean'));
        expect(EffectiveCapabilities.allowsGas(caps, { fO2: 0.209, fHe: 0 })).toBe(true);
        expect(EffectiveCapabilities.allowsGas(caps, { fO2: 1, fHe: 0 })).toBe(true);
        expect(EffectiveCapabilities.allowsGas(caps, { fO2: 0.21, fHe: 0.35 })).toBe(false);
        const hypoxicCaps = EffectiveCapabilities.fromCerts(certs('tdi.trimix'));
        expect(EffectiveCapabilities.allowsGas(hypoxicCaps, { fO2: 0.15, fHe: 0.55 })).toBe(false);
        expect(EffectiveCapabilities.allowsGas(hypoxicCaps, { fO2: 0.18, fHe: 0.45 })).toBe(true);
    });
});
