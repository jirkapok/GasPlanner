import { Precision } from '../common/precision';
import { Certification, CertificationViolation, GasFraction, ViolationKind } from './Certification';
import { GasRules } from './GasRules';

/** Cert-independent facts about a calculated dive, see DiveFactsFactory. */
export interface DiveFacts {
    /** m */
    maxDepth: number;
    /** any ceiling below surface */
    isDeco: boolean;
    /** s of mandatory stop time excluding safety stop; 0 when !isDeco */
    decoTime: number;
    /** distinct compositions breathed in user-defined segments */
    bottomGases: GasFraction[];
    /** distinct compositions first breathed in generated segments */
    decoGases: GasFraction[];
}

export interface CertificationCheckResult {
    /** set when the dive is within limits */
    coveredBy?: Certification;
    /** closest dive cert when not covered and a dive cert is selected */
    closest?: Certification;
    /** [] when coveredBy is set */
    violations: CertificationViolation[];
}

export class CertificationLimitsChecker {
    /**
     * Pure. Returns an empty result when certs is empty.
     * @param certs selected certifications in catalog order (CertificationCatalog.byIds)
     */
    public static check(certs: Certification[], facts: DiveFacts): CertificationCheckResult {
        if (certs.length === 0) {
            return { violations: [] };
        }

        const gasOnly = certs.filter(c => c.gasOnly);
        const diveCerts = certs.filter(c => !c.gasOnly);
        const decoGasViolations = facts.decoGases
            .filter(gas => !certs.some(c => GasRules.allowed(c.limits, gas)))
            .map(gas => ({ kind: ViolationKind.decoGas, gas }));

        if (diveCerts.length === 0) {
            return { violations: [{ kind: ViolationKind.noDiveCert }, ...decoGasViolations] };
        }

        const evaluated = diveCerts.map(cert => ({
            cert,
            violations: CertificationLimitsChecker.coverageViolations(cert, gasOnly, facts)
        }));
        const covering = evaluated.find(e => e.violations.length === 0);

        if (covering && decoGasViolations.length === 0) {
            return { coveredBy: covering.cert, violations: [] };
        }

        const closest = CertificationLimitsChecker.closest(evaluated);
        return {
            closest: closest.cert,
            violations: [...closest.violations, ...decoGasViolations]
        };
    }

    /** Fewest violations, then highest level, then input (catalog) order. evaluated is never empty. */
    private static closest(evaluated: { cert: Certification; violations: CertificationViolation[] }[]):
        { cert: Certification; violations: CertificationViolation[] } {
        return evaluated.reduce((best, current) => {
            const fewer = current.violations.length < best.violations.length;
            const sameCount = current.violations.length === best.violations.length;
            const higher = current.cert.level > best.cert.level;
            return fewer || (sameCount && higher) ? current : best;
        });
    }

    /** Spec §4 steps 1-2 against one dive cert C and the gas-only pool G. */
    private static coverageViolations(cert: Certification, gasOnly: Certification[], facts: DiveFacts): CertificationViolation[] {
        const limits = cert.limits;
        const result: CertificationViolation[] = [];
        const depth = Precision.round(facts.maxDepth);

        if (limits.maxDepth !== undefined && depth > limits.maxDepth) {
            result.push({ kind: ViolationKind.maxDepth, limit: limits.maxDepth, actual: facts.maxDepth });
        }

        if (facts.isDeco && limits.decoAllowed === false) {
            result.push({ kind: ViolationKind.decoNotAllowed });
        }

        const decoLimit = facts.decoGases.length === 0 && limits.maxDecoTimeBackGasOnly !== undefined ?
            limits.maxDecoTimeBackGasOnly : limits.maxDecoTime;
        if (facts.isDeco && decoLimit !== undefined && facts.decoTime > decoLimit) {
            result.push({ kind: ViolationKind.maxDecoTime, limit: decoLimit, actual: facts.decoTime });
        }

        const pool = [cert, ...gasOnly];
        facts.bottomGases
            .filter(gas => !pool.some(c => GasRules.allowed(c.limits, gas)))
            .forEach(gas => result.push(CertificationLimitsChecker.bottomGasViolation(cert, pool, gas)));

        return result;
    }

    /** Reports the most permissive value across {C} ∪ G; falls back to C's own limit for mixed combinations. */
    private static bottomGasViolation(cert: Certification, pool: Certification[], gas: GasFraction): CertificationViolation {
        const permissive = GasRules.mostPermissive(pool.map(c => c.limits));
        const permissiveKind = GasRules.firstViolation(permissive, gas);
        const limits = permissiveKind === undefined ? cert.limits : permissive;
        const kind = permissiveKind ?? GasRules.firstViolation(cert.limits, gas) ?? ViolationKind.helium;

        switch (kind) {
            case ViolationKind.maxO2:
                return { kind, limit: limits.maxO2, actual: gas.fO2, gas };
            case ViolationKind.minO2:
                return { kind, limit: limits.minO2, actual: gas.fO2, gas };
            case ViolationKind.maxHe:
                return { kind, limit: limits.maxHe, actual: gas.fHe, gas };
            default:
                return { kind, gas };
        }
    }
}
