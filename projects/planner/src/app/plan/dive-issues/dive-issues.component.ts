import { Component } from '@angular/core';
import {
    faExclamationCircle, faExclamationTriangle, faInfoCircle
} from '@fortawesome/free-solid-svg-icons';
import _ from 'lodash';
import {
    CertificationCatalog, GasFraction, GasMixtures, GasNames,
    OtuCalculator, Precision, Time, ViolationKind
} from 'scuba-physics';
import { UnitConversion } from '../../shared/UnitConversion';
import { DiveSchedules } from '../../shared/dive.schedules';
import { DiveResults } from '../../shared/diveresults';
import { BoundEvent } from '../../shared/models';

import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { DurationPipe } from '../../pipes/duration.pipe';
import { LocaleNumberPipe } from '../../pipes/locale-number.pipe';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: 'app-dive-issues',
    templateUrl: './dive-issues.component.html',
    styleUrls: ['./dive-issues.component.scss'],
    imports: [FaIconComponent, LocaleNumberPipe, DurationPipe, TranslatePipe]
})
export class DiveIssuesComponent {
    public exclamation = faExclamationCircle;
    public warning = faExclamationTriangle;
    public info = faInfoCircle;
    public otuLimit = OtuCalculator.dailyLimit;
    public readonly kinds = ViolationKind;

    constructor(
        public units: UnitConversion,
        private schedules: DiveSchedules) {
    }

    /** Needs to be sorted by order we want to show them */
    public get events(): BoundEvent[] {
        return _(this.dive.events)
            .sortBy(e => this.severityDescending(e), e => e.timeStamp)
            .value();
    }

    /** Allowed rebreather loop ppO2 range in bars */
    public get minPpO2(): number {
        return GasMixtures.minPpO2;
    }

    public get maxPpO2(): number {
        return this.schedules.selectedOptions.maxPpO2;
    }

    public get maxDecoPpO2(): number {
        return this.schedules.selectedOptions.maxDecoPpO2;
    }

    public get minimumDuration(): number {
        return this.schedules.selectedDepths.planDuration + 1;
    }

    public get noDeco(): number {
        return this.dive.noDecoTime;
    }

    public get dive(): DiveResults {
        return this.schedules.selectedResult;
    }

    public get closestName(): string {
        const closest = this.dive.certificationCheck.closest;
        return closest ? `${CertificationCatalog.agencyName(closest.agency)} ${closest.name}` : '';
    }

    /** in current units */
    public depth(meters?: number): number {
        return this.units.fromMeters(meters ?? 0);
    }

    public minutes(seconds?: number): number {
        return Precision.round(Time.toMinutes(seconds ?? 0));
    }

    public percent(fraction?: number): number {
        return Precision.round((fraction ?? 0) * 100);
    }

    public gasName(gas?: GasFraction): string {
        return gas ? GasNames.nameFor(gas.fO2, gas.fHe) : '';
    }

    private severityDescending(event: BoundEvent): number {
        return 100 - event.severity;
    }
}
