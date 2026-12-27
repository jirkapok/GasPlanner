import { CertificationLimits, CertificationViolation, GasFraction, ViolationKind } from './Certification';
import { GasRules } from './GasRules';

/** Certification independent facts about a calculated dive, see DiveFactsFactory. */
export interface DiveFacts {
    /** m */
    maxDepth: number;
    /** any ceiling below surface */
    isDeco: boolean;
    /** s of the whole ascent without the safety stop; 0 when !isDeco */
    decoTime: number;
    /** distinct compositions breathed in the profile, in first breathed order */
    gases: GasFraction[];
    /** any circuit other than open circuit */
    isRebreather: boolean;
}

export class CertificationLimitsChecker {
    /** m, only calculation noise, smaller than one foot, so limits entered in feet are also checked */
    public static readonly depthTolerance = 0.1;

    /** Pure. Returns no violations for empty limits. */
    public static check(limits: CertificationLimits, facts: DiveFacts): CertificationViolation[] {
        const result: CertificationViolation[] = [];

        if (limits.maxDepth !== undefined && facts.maxDepth > limits.maxDepth + CertificationLimitsChecker.depthTolerance) {
            result.push({ kind: ViolationKind.maxDepth, limit: limits.maxDepth, actual: facts.maxDepth });
        }

        if (facts.isDeco && limits.maxDecoTime === 0) {
            result.push({ kind: ViolationKind.decoNotAllowed });
        }

        if (facts.isDeco && limits.maxDecoTime !== undefined && limits.maxDecoTime > 0 && facts.decoTime > limits.maxDecoTime) {
            result.push({ kind: ViolationKind.maxDecoTime, limit: limits.maxDecoTime, actual: facts.decoTime });
        }

        facts.gases
            .filter(gas => !GasRules.allowed(limits.gasLimit, gas))
            .forEach(gas => result.push({ kind: ViolationKind.gas, gas, gasLimit: limits.gasLimit }));

        if (limits.ccrAllowed === false && facts.isRebreather) {
            result.push({ kind: ViolationKind.ccr });
        }

        return result;
    }
}
