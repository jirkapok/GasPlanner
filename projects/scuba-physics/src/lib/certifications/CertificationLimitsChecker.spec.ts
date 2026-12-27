import { CertificationLimitsChecker, DiveFacts } from './CertificationLimitsChecker';
import { CertificationLimits, GasLimit, ViolationKind } from './Certification';
import { air, ean50, trimix2135 } from './CertificationFixtures.testing';

describe('CertificationLimitsChecker', () => {
    const facts = (overrides: Partial<DiveFacts> = {}): DiveFacts => ({
        maxDepth: 18, isDeco: false, decoTime: 0, gases: [air], isRebreather: false, ...overrides
    });
    const check = (limits: CertificationLimits, dive: DiveFacts) => CertificationLimitsChecker.check(limits, dive);

    it('no limits checks nothing', () => {
        const dive = facts({ maxDepth: 100, isDeco: true, decoTime: 6000, gases: [trimix2135], isRebreather: true });
        expect(check({}, dive)).toEqual([]);
    });

    describe('max depth', () => {
        it('rounded depth within limit', () => {
            expect(check({ maxDepth: 30 }, facts({ maxDepth: 30.4 }))).toEqual([]);
        });

        it('deeper than limit', () => {
            expect(check({ maxDepth: 30 }, facts({ maxDepth: 31 })))
                .toEqual([{ kind: ViolationKind.maxDepth, limit: 30, actual: 31 }]);
        });
    });

    describe('no deco allowed', () => {
        it('no-deco dive passes', () => {
            expect(check({ maxDecoTime: 0 }, facts())).toEqual([]);
        });

        it('deco dive is reported', () => {
            expect(check({ maxDecoTime: 0 }, facts({ isDeco: true, decoTime: 60 })))
                .toEqual([{ kind: ViolationKind.decoNotAllowed }]);
        });
    });

    describe('max deco time', () => {
        it('deco time at limit passes', () => {
            expect(check({ maxDecoTime: 900 }, facts({ isDeco: true, decoTime: 900 }))).toEqual([]);
        });

        it('longer deco time is reported', () => {
            expect(check({ maxDecoTime: 900 }, facts({ isDeco: true, decoTime: 901 })))
                .toEqual([{ kind: ViolationKind.maxDecoTime, limit: 900, actual: 901 }]);
        });

        it('no-deco dive passes', () => {
            expect(check({ maxDecoTime: 900 }, facts())).toEqual([]);
        });
    });

    it('each gas beyond gas limit is reported in gases order', () => {
        const result = check({ gasLimit: GasLimit.nitroxMax40 }, facts({ gases: [air, ean50, trimix2135] }));
        expect(result).toEqual([
            { kind: ViolationKind.gas, gas: ean50, gasLimit: GasLimit.nitroxMax40 },
            { kind: ViolationKind.gas, gas: trimix2135, gasLimit: GasLimit.nitroxMax40 }
        ]);
    });

    describe('rebreather', () => {
        it('not allowed rebreather dive is reported', () => {
            expect(check({ ccrAllowed: false }, facts({ isRebreather: true }))).toEqual([{ kind: ViolationKind.ccr }]);
        });

        it('open circuit dive passes', () => {
            expect(check({ ccrAllowed: false }, facts())).toEqual([]);
        });

        it.each([true, undefined])('ccrAllowed %s allows rebreather dive', (ccrAllowed) => {
            expect(check({ ccrAllowed }, facts({ isRebreather: true }))).toEqual([]);
        });
    });

    it('all violations in fixed order', () => {
        const limits: CertificationLimits = { maxDepth: 18, maxDecoTime: 0, gasLimit: GasLimit.airOnly, ccrAllowed: false };
        const dive = facts({ maxDepth: 40, isDeco: true, decoTime: 600, gases: [ean50], isRebreather: true });
        expect(check(limits, dive).map(v => v.kind)).toEqual([
            ViolationKind.maxDepth, ViolationKind.decoNotAllowed, ViolationKind.gas, ViolationKind.ccr
        ]);
    });
});
