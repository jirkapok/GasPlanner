import { CertificationLimits, GasFraction, ViolationKind } from './Certification';

export class GasRules {
    /** Fractions tolerance, e.g. air is 0.209 but must pass minO2 0.21 */
    public static readonly tolerance = 0.005;

    public static allowed(limits: CertificationLimits, gas: GasFraction): boolean {
        return GasRules.firstViolation(limits, gas) === undefined;
    }

    public static firstViolation(limits: CertificationLimits, gas: GasFraction): ViolationKind | undefined {
        const t = GasRules.tolerance;
        if (gas.fHe > 0 && limits.heliumAllowed === false) {
            return ViolationKind.helium;
        }
        if (limits.maxHe !== undefined && gas.fHe > limits.maxHe + t) {
            return ViolationKind.maxHe;
        }
        if (limits.maxO2 !== undefined && gas.fO2 > limits.maxO2 + t) {
            return ViolationKind.maxO2;
        }
        if (limits.minO2 !== undefined && gas.fO2 < limits.minO2 - t) {
            return ViolationKind.minO2;
        }
        return undefined;
    }

    /** Widest gas limits of all; any undefined value makes that field unbounded. */
    public static mostPermissive(all: CertificationLimits[]): CertificationLimits {
        const result: CertificationLimits = {};
        if (all.length === 0) {
            return result;
        }

        const maxOf = (values: (number | undefined)[]): number | undefined =>
            values.some(v => v === undefined) ? undefined : Math.max(...(values as number[]));
        const minOf = (values: (number | undefined)[]): number | undefined =>
            values.some(v => v === undefined) ? undefined : Math.min(...(values as number[]));
        const maxO2 = maxOf(all.map(l => l.maxO2));
        const minO2 = minOf(all.map(l => l.minO2));
        const maxHe = maxOf(all.map(l => l.maxHe));
        if (maxO2 !== undefined) {
            result.maxO2 = maxO2;
        }
        if (minO2 !== undefined) {
            result.minO2 = minO2;
        }
        if (maxHe !== undefined) {
            result.maxHe = maxHe;
        }
        if (all.every(l => l.heliumAllowed === false)) {
            result.heliumAllowed = false;
        }
        return result;
    }
}
