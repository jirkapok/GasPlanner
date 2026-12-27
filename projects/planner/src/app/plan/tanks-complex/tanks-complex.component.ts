import { Component, Input, OnInit, ChangeDetectorRef } from '@angular/core';
import { MdbDropdownModule } from 'mdb-angular-ui-kit/dropdown';
import { faBatteryHalf, faPlus, faMinus, faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { Precision, TankTemplate, GasToxicity, CircuitType, RebreatherTanks } from 'scuba-physics';
import { PscrOptionsComponent } from '../pscr-options/pscr-options.component';
import { MccrOptionsComponent } from '../mccr-options/mccr-options.component';
import { EccrOptionsComponent } from '../eccr-options/eccr-options.component';
import { takeUntil } from 'rxjs';
import { FormArray, NonNullableFormBuilder, FormGroup, FormControl, ReactiveFormsModule } from '@angular/forms';
import { RangeConstants, UnitConversion } from '../../shared/UnitConversion';
import { InputControls } from '../../shared/inputcontrols';
import { ValidatorGroups } from '../../shared/ValidatorGroups';
import { Streamed } from '../../shared/streamed';
import { TankBound } from '../../shared/models';
import { TanksService } from '../../shared/tanks.service';
import { ReloadDispatcher } from '../../shared/reloadDispatcher';
import { DiveSchedules } from '../../shared/dive.schedules';
import { CertificationsService } from '../../shared/certifications.service';
import { OptionsService } from '../../shared/options.service';
import { CardHeaderComponent } from '../../card-header/card-header.component';
import { MdbAccordionModule } from 'mdb-angular-ui-kit/accordion';

import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { TankSizeComponent } from '../../controls/tank.size/tank.size.component';
import { OxygenDropDownComponent } from '../../controls/oxygen-dropdown/oxygen-dropdown.component';
import { GaslabelComponent } from '../../controls/gaslabel/gaslabel.component';
import { LocaleNumberPipe } from '../../pipes/locale-number.pipe';
import { TranslatePipe } from '@ngx-translate/core';

interface TankRow {
    tankSize: FormControl<number>;
    tankStartPressure: FormControl<number>;
    tankO2: FormControl<number>;
    tankHe: FormControl<number>;
    tankWorkPressure?: FormControl<number>;
}

interface TanksForm {
    boundTanks: FormArray<FormGroup<TankRow>>;
}
import { CertificationWarningComponent } from '../../certification-warning/certification-warning.component';

@Component({
    selector: 'app-tanks-complex',
    templateUrl: './tanks-complex.component.html',
    styleUrls: ['./tanks-complex.component.scss'],
    imports: [
        CertificationWarningComponent,
        ReactiveFormsModule,
        CardHeaderComponent,
        MdbAccordionModule,
        FaIconComponent,
        TankSizeComponent,
        OxygenDropDownComponent,
        GaslabelComponent,
        LocaleNumberPipe,
        TranslatePipe,
        MdbDropdownModule,
        PscrOptionsComponent,
        MccrOptionsComponent,
        EccrOptionsComponent
    ],
})
export class TanksComplexComponent extends Streamed implements OnInit {
    @Input() public rootForm!: FormGroup;
    public icon = faBatteryHalf;
    public errorIcon = faExclamationTriangle;
    public plusIcon = faPlus;
    public minusIcon = faMinus;
    public readonly circuits = CircuitType;
    public tanksForm!: FormGroup<TanksForm>;
    /** Only local state, the tab is not part of the saved preferences */
    private rebreatherTabSelected = false;

    constructor(
        public units: UnitConversion,
        private fb: NonNullableFormBuilder,
        private validators: ValidatorGroups,
        private dispatcher: ReloadDispatcher,
        private schedules: DiveSchedules,
        private certifications: CertificationsService,
        private cdr: ChangeDetectorRef) {
        super();
        this.rootForm = this.fb.group({});
    }

    public get ranges(): RangeConstants {
        return this.units.ranges;
    }

    public get tanks(): TankBound[] {
        return this.tanksService.tanks;
    }

    public get tanksGroup(): FormArray<FormGroup<TankRow>> {
        return this.tanksForm.controls.boundTanks;
    }

    public get toxicity(): GasToxicity {
        return this.schedules.selectedToxicity;
    }

    public get isRebreather(): boolean {
        return this.schedules.selectedOptions.isRebreather;
    }

    public get isMccr(): boolean {
        return this.schedules.selectedOptions.isMccr;
    }

    public get isPscr(): boolean {
        return this.schedules.selectedOptions.isPscr;
    }

    public get isEccr(): boolean {
        return this.schedules.selectedOptions.isEccr;
    }

    /** mCCR or eCCR with diluent and oxygen tanks */
    public get isClosedCircuit(): boolean {
        return this.schedules.selectedOptions.isClosedCircuit;
    }

    /** He inputs are hidden beyond certifications, unless any tank already contains helium */
    public get heliumVisible(): boolean {
        return this.certifications.showHelium(this.tanks);
    }

    /** Circuit types allowed by certification limits, empty when the dropdown is hidden */
    public get circuitTypes(): CircuitType[] {
        return this.certifications.circuitTypes(this.schedules.selectedOptions.circuit);
    }

    /** Standard gases allowed by certifications */
    public get standardGases(): string[] {
        return this.certifications.standardGases(this.heliumVisible);
    }

    /** Help of the currently shown tab */
    public get helpDocument(): string {
        return this.rebreatherTab ? 'rebreather' : 'tanks';
    }

    /** Rebreather options are shown instead of tanks, only for rebreathers */
    public get rebreatherTab(): boolean {
        return this.isRebreather && this.rebreatherTabSelected;
    }

    /** Shows error mark on tanks tab */
    public get tanksInvalid(): boolean {
        return this.tanksForm.invalid;
    }

    /** Shows error mark on rebreather tab, the rebreather form is part of the root form only for rebreathers */
    public get rebreatherInvalid(): boolean {
        const pscrInvalid = this.rootForm.get(PscrOptionsComponent.formName)?.invalid ?? false;
        const mccrInvalid = this.rootForm.get(MccrOptionsComponent.formName)?.invalid ?? false;
        const eccrInvalid = this.rootForm.get(EccrOptionsComponent.formName)?.invalid ?? false;
        return pscrInvalid || mccrInvalid || eccrInvalid;
    }

    private get tanksService(): TanksService {
        return this.schedules.selectedTanks;
    }

    public ngOnInit(): void {
        const rows = this.fb.array(this.createTankControls());
        this.tanksForm = this.fb.group({
            boundTanks: rows
        });

        this.dispatcher.tanksReloaded$.pipe(takeUntil(this.unsubscribe$))
            .subscribe((source: TanksService) => {
                if(this.tanksService === source) {
                    this.reloadAll();
                }
            });

        this.dispatcher.selectedChanged$.pipe(takeUntil(this.unsubscribe$))
            .subscribe(() => this.reloadAll());

        this.dispatcher.optionsReloaded$.pipe(takeUntil(this.unsubscribe$))
            .subscribe((source: OptionsService) => {
                if (this.schedules.selectedOptions === source) {
                    this.lockTankControls();
                }
            });

        this.rootForm.addControl('tanksForm', this.tanksForm);
        this.lockTankControls();
    }

    public useOpenCircuit(): void {
        this.applyCircuit(CircuitType.oc);
    }

    public usePscr(): void {
        this.applyCircuit(CircuitType.pscr);
    }

    public useMccr(): void {
        this.tanksService.prepareForClosedCircuit();
        this.applyCircuit(CircuitType.mccr);
    }

    public useEccr(): void {
        this.tanksService.prepareForClosedCircuit();
        this.applyCircuit(CircuitType.eccr);
    }

    /** mCCR/eCCR diluent label */
    public isDiluent(index: number): boolean {
        return this.isClosedCircuit && index === 0;
    }

    /** mCCR/eCCR oxygen label, its gas can't be changed */
    public isOxygen(index: number): boolean {
        return this.isClosedCircuit && index === RebreatherTanks.oxygenIndex;
    }

    public canRemove(index: number): boolean {
        const circuit = this.schedules.selectedOptions.circuit;
        return index !== 0 && this.tanksService.canRemove(this.tanks[index], circuit);
    }

    public isEnabled(index: number): boolean {
        return this.tanks[index].enabled;
    }

    public canDisable(index: number): boolean {
        return this.schedules.selected.canDisableTank(this.tanks[index]);
    }

    public toggleEnabled(index: number): void {
        this.tanksService.setEnabled(this.tanks[index], !this.isEnabled(index));
        this.lockTankControls();
    }

    public showTanksTab(): void {
        this.rebreatherTabSelected = false;
    }

    public showRebreatherTab(): void {
        this.rebreatherTabSelected = true;
    }

    public gasSac(index: number): number {
        const bound = this.tanks[index];
        const sac = this.schedules.selectedOptions.diverOptions.gasSac(bound.algorithmTank);
        return this.units.fromBar(sac);
    }

    public gasHeInvalid(index: number): boolean {
        const tank = this.tanksGroup.at(index);
        return InputControls.isControlInvalid(tank.controls.tankHe);
    }

    public gasO2Invalid(index: number): boolean {
        const tank = this.tanksGroup.at(index);
        return InputControls.isControlInvalid(tank.controls.tankO2);
    }

    public workPressureInvalid(index: number): boolean {
        const tank = this.tanksGroup.at(index);
        return InputControls.isControlInvalid(tank.controls.tankWorkPressure);
    }

    public startPressureInvalid(index: number): boolean {
        const tank = this.tanksGroup.at(index);
        return InputControls.isControlInvalid(tank.controls.tankStartPressure);
    }

    public tankSizeInvalid(index: number): boolean {
        const tank = this.tanksGroup.at(index);
        return InputControls.isControlInvalid(tank.controls.tankSize);
    }

    public addTank(): void {
        if (this.rootForm.invalid) {
            return;
        }

        this.tanksService.addTank();
        const lastTank = this.tanks[this.tanks.length - 1];
        const levelControls = this.createTankControl(lastTank);
        this.tanksGroup.push(levelControls);
    }

    public removeTank(index: number): void {
        if (this.rootForm.invalid || !this.canRemove(index)) {
            return;
        }

        const bound = this.tanks[index];
        this.tanksService.removeTank(bound);
        this.tanksGroup.removeAt(index);
    }

    public assignTankTemplate(index: number, template: TankTemplate): void {
        const bound = this.tanks[index];
        bound.assignTemplate(template);
        this.reload(bound, index);

        // checked after reload, because the template may fix invalid tank values
        if (this.rootForm.invalid) {
            return;
        }

        this.dispatcher.sendTankChanged();
    }

    public tankChanged(index: number): void {
        if (this.rootForm.invalid) {
            return;
        }

        const tankControl = this.tanksGroup.at(index);
        const bound = this.tanks[index];

        // raw values, because the mCCR oxygen gas controls are disabled
        const values = tankControl.getRawValue();
        bound.size = Number(values.tankSize);
        bound.workingPressure = Number(values.tankWorkPressure);
        bound.startPressure = Number(values.tankStartPressure);
        bound.assignGas(Number(values.tankO2), Number(values.tankHe));

        this.reloadGas(bound, tankControl);
        this.dispatcher.sendTankChanged();
    }

    public standardGasApplied(index: number): void {
        const tankControl = this.tanksGroup.at(index);
        const bound = this.tanks[index];

        tankControl.patchValue({
            tankHe: bound.he
        });

        this.tankChanged(index);
    }

    private applyCircuit(circuit: CircuitType): void {
        const options = this.schedules.selectedOptions;
        options.circuit = circuit;
        this.lockTankControls();

        if (circuit === CircuitType.oc) {
            this.rebreatherTabSelected = false;
        }

        // hidden rebreather forms reload stored values, otherwise their invalid values block the planner without visible reason
        this.dispatcher.sendOptionsReloaded(options);

        if (this.rootForm.invalid) {
            return;
        }

        this.dispatcher.sendOptionsChanged();
    }

    private reloadAll(): void {
        // existing rows are only updated, recreating all of them rebuilds the accordion during change detection
        while (this.tanksGroup.length > this.tanks.length) {
            this.tanksGroup.removeAt(this.tanksGroup.length - 1);
        }

        this.tanks.forEach((bound, index) => {
            if (index < this.tanksGroup.length) {
                this.reload(bound, index);
            } else {
                this.tanksGroup.push(this.createTankControl(bound));
            }
        });

        this.lockTankControls();
        // reload comes from outside of this component (e.g. url, other dive or circuit switch)
        this.cdr.markForCheck();
    }

    /**
     * Excluded tank is not editable, its values are not validated.
     * mCCR/eCCR oxygen tank gas is fixed, only its size and pressure are editable.
     */
    private lockTankControls(): void {
        this.tanksGroup.controls.forEach((tankControl, index) => {
            if (!this.isEnabled(index)) {
                tankControl.disable({ emitEvent: false });
                return;
            }

            tankControl.enable({ emitEvent: false });
            const gasControls = [tankControl.controls.tankO2, tankControl.controls.tankHe];
            const locked = this.isOxygen(index);
            gasControls.forEach(c => locked ? c.disable({ emitEvent: false }) : c.enable({ emitEvent: false }));
        });
    }

    private reloadGas(bound: TankBound, tankControl: FormGroup<TankRow>): void {
        // to enforce reload he and O2 fields in case the affected each other
        tankControl.patchValue({
            tankO2: bound.o2,
            tankHe: bound.he
        });
    }

    private reload(bound: TankBound, index: number): void {
        const tankControl = this.tanksGroup.at(index);

        tankControl.patchValue({
            tankSize: Precision.round(bound.size, 1), // because of HP100 template
            tankWorkPressure: bound.workingPressure,
            tankStartPressure: bound.startPressure,
            tankO2: bound.o2,
            tankHe: bound.he
        });
    }

    private createTankControls(): FormGroup<TankRow>[] {
        const created: FormGroup<TankRow>[] = [];
        for (const bound of this.tanks) {
            const newControl = this.createTankControl(bound);
            created.push(newControl);
        }

        return created;
    }

    private createTankControl(tank: TankBound): FormGroup<TankRow> {
        const rowControls: FormGroup<TankRow> = this.fb.group({
            tankSize: [Precision.round(tank.size, 1), this.validators.tankSize],
            tankStartPressure: [Precision.round(tank.startPressure, 1), this.validators.tankPressure],
            tankO2: [Precision.round(tank.o2, 1), this.validators.trimixOxygen],
            tankHe: [Precision.round(tank.he, 1), this.validators.trimixHe],
        });

        if (this.units.imperialUnits) {
            const wpControl = this.fb.control(Precision.round(tank.workingPressure, 1), this.validators.tankPressure);
            rowControls.addControl('tankWorkPressure', wpControl);
        }

        return rowControls;
    }
}
