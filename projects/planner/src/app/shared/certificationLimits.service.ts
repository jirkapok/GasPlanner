import {
    CertificationCatalog, CertificationCheckResult, CertificationLimitsChecker, DiveFacts
} from 'scuba-physics';
import { ApplicationSettingsService } from './ApplicationSettings';

/** Checks calculated dives against the selected certifications. Created by PlannerService. */
export class CertificationLimitsService {
    constructor(private appSettings: ApplicationSettingsService) {
    }

    public check(facts: DiveFacts): CertificationCheckResult {
        const selected = CertificationCatalog.byIds(this.appSettings.certifications);
        return CertificationLimitsChecker.check(selected, facts);
    }
}
