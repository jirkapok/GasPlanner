import { Injectable } from '@angular/core';
import { Capabilities, CertificationCatalog, EffectiveCapabilities } from 'scuba-physics';

/** UI side of certifications: selection helpers and capabilities for hiding. */
@Injectable()
export class CertificationsService {
    public capabilitiesFor(ids: string[]): Capabilities {
        return EffectiveCapabilities.fromCerts(CertificationCatalog.byIds(ids));
    }

    /** New selection in catalog order without duplicates */
    public toggled(ids: string[], id: string, selected: boolean): string[] {
        const withoutId = ids.filter(i => i !== id);
        const next = selected ? [...withoutId, id] : withoutId;
        return CertificationCatalog.byIds(next).map(c => c.id);
    }
}
