import { Certification, GasFraction } from './Certification';
import { GasRules } from './GasRules';

/** Per-field most permissive union of selected certs; undefined = unbounded. UI hiding only (spec §7). */
export interface Capabilities {
    maxDepth?: number;
    decoAllowed: boolean;
    minO2?: number;
    maxO2?: number;
    heliumAllowed: boolean;
    maxHe?: number;
}

export class EffectiveCapabilities {
    public static fromCerts(certs: Certification[]): Capabilities {
        const diveCerts = certs.filter(c => !c.gasOnly);
        const gas = GasRules.mostPermissive(certs.map(c => c.limits));
        const result: Capabilities = {
            decoAllowed: diveCerts.length === 0 || diveCerts.some(c => c.limits.decoAllowed !== false),
            heliumAllowed: gas.heliumAllowed !== false
        };

        const depths = diveCerts.map(c => c.limits.maxDepth).filter((d): d is number => d !== undefined);
        if (depths.length > 0 && depths.length === diveCerts.length) {
            result.maxDepth = Math.max(...depths);
        }
        if (gas.minO2 !== undefined) {
            result.minO2 = gas.minO2;
        }
        if (gas.maxO2 !== undefined) {
            result.maxO2 = gas.maxO2;
        }
        if (gas.maxHe !== undefined) {
            result.maxHe = gas.maxHe;
        }
        return result;
    }

    /** O2 range and helium only, maxHe is never used for hiding (spec §7) */
    public static allowsGas(capabilities: Capabilities, gas: GasFraction): boolean {
        return GasRules.allowed({
            minO2: capabilities.minO2,
            maxO2: capabilities.maxO2,
            heliumAllowed: capabilities.heliumAllowed ? undefined : false
        }, gas);
    }
}
