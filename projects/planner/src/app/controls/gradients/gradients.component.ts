import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { NonNullableFormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { OptionDefaults, Precision } from 'scuba-physics';
import { InputControls } from '../../shared/inputcontrols';
import { Gradients, StandardGradients } from '../../shared/standard-gradients';
import { ValidatorGroups } from '../../shared/ValidatorGroups';
import { NgClass } from '@angular/common';
import { MdbFormsModule } from 'mdb-angular-ui-kit/forms';
import { MdbDropdownModule } from 'mdb-angular-ui-kit/dropdown';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
    selector: 'app-gradients',
    templateUrl: './gradients.component.html',
    styleUrls: ['./gradients.component.scss'],
    imports: [ReactiveFormsModule, NgClass, MdbFormsModule, MdbDropdownModule, TranslatePipe]
})
export class GradientsComponent implements OnInit {
    @Input() public showTitle = false;
    @Input() public simple = false;
    @Input() public gfLow = OptionDefaults.gfLow;
    @Input() public gfHigh = OptionDefaults.gfHigh;
    @Input() public gfForm!: FormGroup;
    @Output() public inputChange = new EventEmitter<Gradients>();
    public readonly minGradient = ValidatorGroups.minGradient;
    public readonly maxGradient = ValidatorGroups.maxGradient;

    constructor(private fb: NonNullableFormBuilder,
        private validators: ValidatorGroups) { }

    protected get conservatism(): string {
        return StandardGradients.labelFor(this.gfLow, this.gfHigh);
    }

    protected get gfLowInvalid(): boolean {
        const gfLowField = this.gfForm.controls.gfLow;
        return InputControls.isControlInvalid(gfLowField);
    }

    protected get gfHighInvalid(): boolean {
        const gfHighField = this.gfForm.controls.gfHigh;
        return InputControls.isControlInvalid(gfHighField);
    }

    protected get lowName(): string {
        return StandardGradients.lowName;
    }

    protected get mediumName(): string {
        return StandardGradients.mediumName;
    }

    protected get highName(): string {
        return StandardGradients.highName;
    }

    public gfHighChanged(): void {
        if (this.gfHighInvalid) {
            return;
        }

        const newValue = Number(this.gfForm.controls.gfHigh.value);
        this.gfHigh = newValue / 100;
        this.inputChange.emit(new Gradients(this.gfLow, this.gfHigh));
    }

    public gfLowChanged(): void {
        if (this.gfLowInvalid) {
            return;
        }

        const newValue = Number(this.gfForm.controls.gfLow.value);
        this.gfLow = newValue / 100;
        this.inputChange.emit(new Gradients(this.gfLow, this.gfHigh));
    }

    public ngOnInit(): void {
        if(!this.gfForm) {
            this.gfForm = this.fb.group({
                gfLow: [Precision.round(this.gfLow * 100, 1), this.validators.gradients],
                gfHigh: [Precision.round(this.gfHigh * 100, 1), this.validators.gradients]
            });
        }
    }

    public lowConservatism(): void {
        this.applyStandards(StandardGradients.lowName);
    }

    public mediumConservatism(): void {
        this.applyStandards(StandardGradients.mediumName);
    }

    public highConservatism(): void {
        this.applyStandards(StandardGradients.highName);
    }

    private applyStandards(label: string): void {
        const toApply = StandardGradients.get(label);
        this.gfLow = toApply.gfLow;
        this.gfHigh = toApply.gfHigh;
        this.gfForm.patchValue({
            gfLow: Precision.round(this.gfLow * 100, 1),
            gfHigh: Precision.round(this.gfHigh * 100, 1),
            conservatism: this.conservatism
        });
        this.inputChange.emit(new Gradients(this.gfLow, this.gfHigh));
    }
}
