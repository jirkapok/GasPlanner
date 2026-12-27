import { CertificationLimitsChecker, CertificationViolation, DiveFacts } from 'scuba-physics';
import { ApplicationSettingsService } from './ApplicationSettings';

/** Checks calculated dives against the certification limits. Created by PlannerService. */
export class CertificationLimitsService {
    constructor(private appSettings: ApplicationSettingsService) {
    }

    public check(facts: DiveFacts): CertificationViolation[] {
        return CertificationLimitsChecker.check(this.appSettings.certificationLimits, facts);
    }
}
