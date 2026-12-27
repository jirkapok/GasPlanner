import { booleanAttribute, Component, Input } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCreditCard } from '@fortawesome/free-solid-svg-icons';
import { TranslatePipe } from '@ngx-translate/core';
import { DiveSchedules } from '../shared/dive.schedules';

/** Yellow card icon in the box header, when the selected dive exceeds certification limits of the box */
@Component({
    selector: 'app-certification-warning',
    templateUrl: './certification-warning.component.html',
    imports: [FaIconComponent, TranslatePipe]
})
export class CertificationWarningComponent {
    @Input() public area: 'tanks' | 'depths' = 'tanks';
    /** Same space as between header controls and the help button, when followed by another header control */
    @Input({ transform: booleanAttribute }) public spaceAfter = false;
    public readonly icon = faCreditCard;

    constructor(private schedules: DiveSchedules) {
    }

    public get visible(): boolean {
        const dive = this.schedules.selected.diveResult;
        return this.area === 'tanks' ? dive.hasTanksCertificationViolations : dive.hasDepthsCertificationViolations;
    }

    public get tooltip(): string {
        return `certificationWarning.${this.area}`;
    }
}
