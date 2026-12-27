import { GasFraction, GasLimit } from './Certification';

export class GasRules {
    /** Fractions tolerance, e.g. air is 0.209 but must pass 0.21 */
    public static readonly tolerance = 0.005;
    private static readonly airO2 = 0.21;
    private static readonly nitroxMaxO2 = 0.4;
    private static readonly normoxicMinO2 = 0.18;

    /** undefined gas limit allows any gas */
    public static allowed(gasLimit: GasLimit | undefined, gas: GasFraction): boolean {
        const t = GasRules.tolerance;
        const hasHelium = gas.fHe > 0;

        switch (gasLimit) {
            case GasLimit.airOnly:
                return !hasHelium && Math.abs(gas.fO2 - GasRules.airO2) <= t;
            case GasLimit.nitroxMax40:
                return !hasHelium && gas.fO2 >= GasRules.airO2 - t && gas.fO2 <= GasRules.nitroxMaxO2 + t;
            case GasLimit.nitroxMax100:
                return !hasHelium;
            case GasLimit.normoxicTrimix:
                return !hasHelium || gas.fO2 >= GasRules.normoxicMinO2 - t;
            default:
                return true;
        }
    }
}
