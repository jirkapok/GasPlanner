import { computed, Injectable } from '@angular/core';
import {
    Capabilities, CertificationCatalog, EffectiveCapabilities, GasNames, StandardGases
} from 'scuba-physics';
import { ApplicationSettingsService } from './ApplicationSettings';

/** UI side of certifications: selection helpers and capabilities for hiding. */
@Injectable()
export class CertificationsService {
    /** Same list instance until certifications change, because it is bound to the gas dropdown input */
    private readonly _allGases = computed(() => this.allowedGases(StandardGases.allNames()));
    private readonly _nitroxGases = computed(() => this.allowedGases(StandardGases.nitroxNames()));

    constructor(private appSettings: ApplicationSettingsService) {
    }

    /** Hiding applies only when certifications are selected and the hide switch is on */
    public get hidingActive(): boolean {
        return this.appSettings.hideBeyondCertifications && this.appSettings.certifications.length > 0;
    }

    private get capabilities(): Capabilities {
        return this.capabilitiesFor(this.appSettings.certifications);
    }

    public capabilitiesFor(ids: string[]): Capabilities {
        return EffectiveCapabilities.fromCerts(CertificationCatalog.byIds(ids));
    }

    /** New selection in catalog order without duplicates */
    public toggled(ids: string[], id: string, selected: boolean): string[] {
        const withoutId = ids.filter(i => i !== id);
        const next = selected ? [...withoutId, id] : withoutId;
        return CertificationCatalog.byIds(next).map(c => c.id);
    }

    /** Never hides helium already used by a tank */
    public showHelium(tanks: { he: number }[]): boolean {
        if (!this.hidingActive || tanks.some(t => t.he > 0)) {
            return true;
        }

        return this.capabilities.heliumAllowed;
    }

    /** Standard gas names allowed by at least one selected certification */
    public standardGases(showTrimix: boolean): string[] {
        return showTrimix ? this._allGases() : this._nitroxGases();
    }

    private allowedGases(names: string[]): string[] {
        if (!this.hidingActive) {
            return names;
        }

        const capabilities = this.capabilities;
        // air is the default gas of every diver, gas-only certs like TDI Nitrox start at 22 % O2
        return names.filter(name => {
            if (name === GasNames.airName) {
                return true;
            }

            const gas = StandardGases.byName(name);
            return gas !== null && EffectiveCapabilities.allowsGas(capabilities, gas);
        });
    }
}
