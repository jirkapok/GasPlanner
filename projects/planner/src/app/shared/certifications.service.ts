import { computed, Injectable } from '@angular/core';
import {
    Certification, CertificationCatalog, CertificationLimits, CircuitType,
    GasLimit, GasNames, GasRules, Precision, StandardGases, Time
} from 'scuba-physics';
import { ApplicationSettingsService } from './ApplicationSettings';
import { UnitConversion } from './UnitConversion';

/** Certification limits as edited in the settings form, empty field means not checked */
export interface CertificationLimitsForm {
    /** in current length units */
    maxDepth: number | null;
    /** in minutes */
    maxDecoTime: number | null;
    gasLimit: GasLimit | null;
    ccrAllowed: boolean;
}

/** UI side of certifications: catalog for the settings and hiding of plan features beyond the limits. */
@Injectable()
export class CertificationsService {
    private static readonly allCircuits = [CircuitType.oc, CircuitType.pscr, CircuitType.mccr, CircuitType.eccr];
    private static readonly heliumLimits = [GasLimit.normoxicTrimix, GasLimit.hypoxicTrimix];

    public readonly certifications: Certification[] = CertificationCatalog.all;
    public readonly gasLimits: GasLimit[] = [
        GasLimit.airOnly, GasLimit.nitroxMax40, GasLimit.nitroxMax100, GasLimit.normoxicTrimix, GasLimit.hypoxicTrimix
    ];

    /** Same list instance until limits change, because it is bound to the gas dropdown input */
    private readonly _allGases = computed(() => this.allowedGases(StandardGases.allNames()));
    private readonly _nitroxGases = computed(() => this.allowedGases(StandardGases.nitroxNames()));

    constructor(private appSettings: ApplicationSettingsService, private units: UnitConversion) {
    }

    private get limits(): CertificationLimits {
        return this.appSettings.certificationLimits;
    }

    /** Gas limit is applied to the plan only when the hide switch is on */
    private get hiddenGasLimit(): GasLimit | undefined {
        return this.appSettings.hideBeyondCertifications ? this.limits.gasLimit : undefined;
    }

    /** Never hides helium already used by a tank */
    public showHelium(tanks: { he: number }[]): boolean {
        const gasLimit = this.hiddenGasLimit;
        if (gasLimit === undefined || tanks.some(t => t.he > 0)) {
            return true;
        }

        return CertificationsService.heliumLimits.includes(gasLimit);
    }

    /** Standard gas names allowed by the gas limit, air is always kept */
    public standardGases(showTrimix: boolean): string[] {
        return showTrimix ? this._allGases() : this._nitroxGases();
    }

    /** Circuit types offered for the dive, empty if only open circuit is allowed and already used */
    public circuitTypes(current: CircuitType): CircuitType[] {
        const enforced = this.appSettings.hideBeyondCertifications && this.limits.ccrAllowed === false;
        if (!enforced) {
            return CertificationsService.allCircuits;
        }

        return current === CircuitType.oc ? [] : [CircuitType.oc, current];
    }

    /** Case insensitive, every word of the text has to be part of the certification name. Empty text finds all. */
    public search(text: string): Certification[] {
        const words = text.toLowerCase().split(/\s+/).filter(w => w.length > 0);
        return this.certifications.filter(c => {
            const name = c.name.toLowerCase();
            return words.every(w => name.includes(w));
        });
    }

    public toForm(limits: CertificationLimits): CertificationLimitsForm {
        return {
            maxDepth: limits.maxDepth === undefined ? null : Precision.round(this.units.fromMeters(limits.maxDepth)),
            maxDecoTime: limits.maxDecoTime === undefined ? null : Precision.round(Time.toMinutes(limits.maxDecoTime)),
            gasLimit: limits.gasLimit ?? null,
            ccrAllowed: limits.ccrAllowed !== false
        };
    }

    public fromForm(values: CertificationLimitsForm): CertificationLimits {
        const result: CertificationLimits = {};
        if (values.maxDepth !== null) {
            result.maxDepth = this.units.toMeters(values.maxDepth);
        }
        if (values.maxDecoTime !== null) {
            result.maxDecoTime = Time.toSeconds(values.maxDecoTime);
        }
        if (values.gasLimit !== null) {
            result.gasLimit = values.gasLimit;
        }
        result.ccrAllowed = values.ccrAllowed;
        return result;
    }

    private allowedGases(names: string[]): string[] {
        const gasLimit = this.hiddenGasLimit;
        if (gasLimit === undefined) {
            return names;
        }

        return names.filter(name => {
            if (name === GasNames.airName) {
                return true;
            }

            const gas = StandardGases.byName(name);
            return gas !== null && GasRules.allowed(gasLimit, gas);
        });
    }
}
