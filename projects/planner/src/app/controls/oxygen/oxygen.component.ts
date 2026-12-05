import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';
import { NonNullableFormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Tank, GasToxicity } from 'scuba-physics';
import { UnitConversion } from '../../shared/UnitConversion';
import { TankBound } from '../../shared/models';
import { OxygenDropDownComponent } from '../oxygen-dropdown/oxygen-dropdown.component';
import { GaslabelComponent } from '../gaslabel/gaslabel.component';

@Component({
    selector: 'app-oxygen',
    templateUrl: './oxygen.component.html',
    styleUrls: ['./oxygen.component.scss'],
    imports: [ReactiveFormsModule, OxygenDropDownComponent, GaslabelComponent]
})
export class OxygenComponent implements OnInit {
    @Input() public tank = new TankBound(new Tank(15, 200, 21), this.units);
    @Input() public toxicity = new GasToxicity();
    @Input() public showBestMix = true;
    @Input() public nitroxForm!: FormGroup;
    @Input() public controlName = 'o2';
    /** When set, replaces the default standard gas list of the dropdown */
    @Input() public gasNames?: string[];
    @Output() public gasChange = new EventEmitter<number>();
    @Output() public standardGasApplied = new EventEmitter<string>();
    @Output() public assignBestMix = new EventEmitter();

    constructor(
        private fb: NonNullableFormBuilder,
        public units: UnitConversion) {
    }

    public ngOnInit(): void {
        if (!this.nitroxForm) {
            this.nitroxForm = this.fb.group({});
        }
    }

    public fireAssignBestMix(): void {
        this.assignBestMix.emit();
    }
}
