import { GasFraction, GasLimit } from './Certification';
import { GasRules } from './GasRules';
import {
    air, ean32, ean40, hypoxicNitrox, oxygen, trimix1555, trimix1845, trimix2135
} from './CertificationFixtures.testing';

describe('GasRules', () => {
    const cases: [GasLimit | undefined, string, GasFraction, boolean][] = [
        [undefined, 'Trimix 15/55', trimix1555, true],
        [GasLimit.airOnly, 'Air', air, true],
        [GasLimit.airOnly, 'EAN32', ean32, false],
        [GasLimit.airOnly, 'Trimix 21/35', trimix2135, false],
        [GasLimit.airOnly, 'hypoxic nitrox', hypoxicNitrox, false],
        [GasLimit.nitroxMax40, 'Air', air, true],
        [GasLimit.nitroxMax40, 'EAN40', ean40, true],
        [GasLimit.nitroxMax40, 'EAN41', { fO2: 0.41, fHe: 0 }, false],
        [GasLimit.nitroxMax40, 'hypoxic nitrox', hypoxicNitrox, false],
        [GasLimit.nitroxMax40, 'Trimix 21/35', trimix2135, false],
        [GasLimit.nitroxMax100, 'Oxygen', oxygen, true],
        [GasLimit.nitroxMax100, 'hypoxic nitrox', hypoxicNitrox, true],
        [GasLimit.nitroxMax100, 'Trimix 21/35', trimix2135, false],
        [GasLimit.normoxicTrimix, 'hypoxic nitrox', hypoxicNitrox, true],
        [GasLimit.normoxicTrimix, 'Trimix 18/45', trimix1845, true],
        [GasLimit.normoxicTrimix, 'Trimix 17.6/45 (tolerance)', { fO2: 0.176, fHe: 0.45 }, true],
        [GasLimit.normoxicTrimix, 'Trimix 15/55', trimix1555, false],
        [GasLimit.hypoxicTrimix, 'Trimix 15/55', trimix1555, true]
    ];

    it.each(cases)('%s allows %s: %s', (gasLimit, _name, gas, expected) => {
        expect(GasRules.allowed(gasLimit, gas)).toBe(expected);
    });
});
