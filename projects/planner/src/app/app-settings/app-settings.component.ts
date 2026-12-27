import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import {
    AbstractControl, NonNullableFormBuilder, FormGroup, FormControl, ReactiveFormsModule
} from '@angular/forms';
import { Location } from '@angular/common';
import { faFlag } from '@fortawesome/free-regular-svg-icons';
import { faUserCog } from '@fortawesome/free-solid-svg-icons';
import { SettingsNormalizationService } from '../shared/settings-normalization.service';
import { RangeConstants, UnitConversion } from '../shared/UnitConversion';
import { SubViewStorage } from '../shared/subViewStorage';
import { ApplicationSettingsService } from '../shared/ApplicationSettings';
import { InputControls } from '../shared/inputcontrols';
import { ValidatorGroups } from '../shared/ValidatorGroups';
import { Certification, CertificationLimits, GasLimit, Precision } from 'scuba-physics';
import { ReloadDispatcher } from '../shared/reloadDispatcher';
import { ViewState } from '../shared/views.model';
import { KnownViews } from '../shared/viewStates';
import { CardHeaderComponent } from '../card-header/card-header.component';
import { MdbCheckboxModule } from 'mdb-angular-ui-kit/checkbox';
import { MdbFormsModule } from 'mdb-angular-ui-kit/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageDropdownComponent } from '../language-dropdown/language-dropdown.component';
import { MdbDropdownModule } from 'mdb-angular-ui-kit/dropdown';
import { CertificationLimitsForm, CertificationsService } from '../shared/certifications.service';
import { TextConstants } from '../shared/TextConstants';

@Component({
    selector: 'app-app-settings',
    templateUrl: './app-settings.component.html',
    styleUrls: ['./app-settings.component.scss'],
    imports: [
        ReactiveFormsModule,
        CardHeaderComponent,
        MdbCheckboxModule,
        MdbFormsModule,
        TranslatePipe,
        LanguageDropdownComponent,
        MdbDropdownModule
    ]
})
export class AppSettingsComponent implements OnInit {
    public readonly flagIcon = faFlag;
    public readonly diverIcon = faUserCog;
    /** undefined means no limit */
    public selectedCertification?: Certification;
    /** Text of the certification search box */
    public certificationSearch = '';

    public settingsForm!: FormGroup<{
        imperialUnits: FormControl<boolean>;
        maxDensity: FormControl<number>;
        primaryTankReserve: FormControl<number>;
        stageTankReserve: FormControl<number>;
        icdIgnored: FormControl<boolean>;
        densityIgnored: FormControl<boolean>;
        noDecoIgnored: FormControl<boolean>;
        missingAirBreak: FormControl<boolean>;
        hideBeyondCertifications: FormControl<boolean>;
        certMaxDepth: FormControl<number | null>;
        certMaxDecoTime: FormControl<number | null>;
        certGasLimit: FormControl<GasLimit | null>;
        certCcrAllowed: FormControl<boolean>;
    }>;

    constructor(
        public units: UnitConversion,
        private settingsNormalization: SettingsNormalizationService,
        private views: SubViewStorage,
        public appSettings: ApplicationSettingsService,
        private dispatcher: ReloadDispatcher,
        private viewStates: SubViewStorage,
        private formBuilder: NonNullableFormBuilder,
        private cd: ChangeDetectorRef,
        private validators: ValidatorGroups,
        public certifications: CertificationsService,
        public location: Location) {
        this.loadState();
        this.saveState();
    }

    public get ranges(): RangeConstants {
        return this.units.ranges;
    }

    public get maxDensityInvalid(): boolean {
        const control = this.settingsForm.controls.maxDensity;
        return InputControls.isControlInvalid(control);
    }

    public get primaryTankReserveInvalid(): boolean {
        const control = this.settingsForm.controls.primaryTankReserve;
        return InputControls.isControlInvalid(control);
    }

    public get stageTankReserveInvalid(): boolean {
        const control = this.settingsForm.controls.stageTankReserve;
        return InputControls.isControlInvalid(control);
    }

    public get certMaxDepthInvalid(): boolean {
        return InputControls.isControlInvalid(this.settingsForm.controls.certMaxDepth);
    }

    public get certMaxDecoTimeInvalid(): boolean {
        return InputControls.isControlInvalid(this.settingsForm.controls.certMaxDecoTime);
    }

    public get foundCertifications(): Certification[] {
        return this.certifications.search(this.certificationSearch);
    }

    /** Typed text has to be confirmed by selecting a certification, empty text means no limit */
    public get canUseCertification(): boolean {
        return this.selectedCertification !== undefined || this.certificationSearch.trim() === '';
    }

    public get noLimitName(): string {
        return TextConstants.gasLimitName();
    }

    public get selectedGasLimitName(): string {
        return this.gasLimitName(this.settingsForm.controls.certGasLimit.value ?? undefined);
    }

    public get densityStep(): number {
        return Math.pow(0.1, this.ranges.densityRounding);
    }

    private get maxDensity(): number {
        return Precision.round(this.appSettings.maxGasDensity, this.ranges.densityRounding);
    }

    private get primaryTankReserve(): number {
        return Precision.round(this.appSettings.primaryTankReserve);
    }

    private get stageTankReserve(): number {
        return Precision.round(this.appSettings.stageTankReserve);
    }

    /** The form shows rounded values, so stored limits are replaced only when the user changed them */
    private get limitControls(): AbstractControl[] {
        const controls = this.settingsForm.controls;
        return [controls.certMaxDepth, controls.certMaxDecoTime, controls.certGasLimit, controls.certCcrAllowed];
    }

    private get limitsForm(): CertificationLimitsForm {
        const values = this.settingsForm.getRawValue();
        return {
            maxDepth: values.certMaxDepth,
            maxDecoTime: values.certMaxDecoTime,
            gasLimit: values.certGasLimit,
            ccrAllowed: values.certCcrAllowed
        };
    }

    public ngOnInit(): void {
        // we can't use view state here, because wouldn't be able to see the current state
        // see also use method
        const limits = this.certifications.toForm(this.appSettings.certificationLimits);

        this.settingsForm = this.formBuilder.group({
            imperialUnits: [this.units.imperialUnits, this.validators.required],
            maxDensity: [this.maxDensity, this.validators.maxDensity],
            primaryTankReserve: [this.primaryTankReserve, this.validators.tankPressure],
            stageTankReserve: [this.stageTankReserve, this.validators.tankPressure],
            densityIgnored: [this.appSettings.densityIgnored, this.validators.required],
            icdIgnored: [this.appSettings.icdIgnored, this.validators.required],
            noDecoIgnored: [this.appSettings.noDecoIgnored, this.validators.required],
            missingAirBreak: [this.appSettings.missingAirBreakIgnored, this.validators.required],
            hideBeyondCertifications: [this.appSettings.hideBeyondCertifications, this.validators.required],
            certMaxDepth: this.formBuilder.control<number | null>(limits.maxDepth, this.validators.certificationDepth),
            certMaxDecoTime: this.formBuilder.control<number | null>(limits.maxDecoTime, this.validators.certificationDecoTime),
            certGasLimit: this.formBuilder.control<GasLimit | null>(limits.gasLimit),
            certCcrAllowed: [limits.ccrAllowed]
        });
    }

    public gasLimitName(limit?: GasLimit): string {
        return TextConstants.gasLimitName(limit);
    }

    public searchCertification(text: string): void {
        this.certificationSearch = text;
        this.selectedCertification = undefined;
    }

    public selectCertification(certification?: Certification): void {
        this.selectedCertification = certification;
        this.certificationSearch = certification?.name ?? '';
    }

    /** Only fills the form, limits are stored by the use button */
    public useCertification(): void {
        this.patchLimits(this.selectedCertification?.limits ?? {});
    }

    public selectGasLimit(limit?: GasLimit): void {
        this.settingsForm.patchValue({ certGasLimit: limit ?? null });
        this.settingsForm.controls.certGasLimit.markAsDirty();
    }

    /**
     * This is the only one component, which does not save data directly,
     * because it is used in calculation, and user can't roll back otherwise.
     **/
    public use(): void {
        if (this.settingsForm.invalid) {
            return;
        }

        const newValues = this.settingsForm.value;
        this.appSettings.icdIgnored = Boolean(newValues.icdIgnored);
        this.appSettings.densityIgnored = Boolean(newValues.densityIgnored);
        this.appSettings.noDecoIgnored = Boolean(newValues.noDecoIgnored);
        this.appSettings.missingAirBreakIgnored = Boolean(newValues.missingAirBreak);
        this.appSettings.maxGasDensity = Number(newValues.maxDensity);
        this.appSettings.primaryTankReserve = Number(newValues.primaryTankReserve);
        this.appSettings.stageTankReserve = Number(newValues.stageTankReserve);
        this.appSettings.hideBeyondCertifications = Boolean(newValues.hideBeyondCertifications);
        if (this.limitControls.some(c => c.dirty)) {
            // form values are still in the old units
            this.appSettings.certificationLimits = this.certifications.fromForm(this.limitsForm);
            this.limitControls.forEach(c => c.markAsPristine());
        }
        // apply imperial last, to be able to apply in current units
        this.units.imperialUnits = Boolean(newValues.imperialUnits);

        this.settingsNormalization.apply();
        this.views.reset();
        this.reLoad();
        this.dispatcher.sendSetSimple(); // the only one event, which triggers all dives calculation

        // only to recheck the form validity
        this.cd.detectChanges();
    }

    /** don't apply yet, let the user confirm */
    public resetToDefault(): void {
        this.settingsForm.patchValue({
            imperialUnits: false,
            // needs to be in current units, because range is not applied yet
            maxDensity: Precision.round(this.appSettings.defaultMaxGasDensity, this.ranges.densityRounding),
            primaryTankReserve: Precision.round(this.appSettings.defaultPrimaryTankReserve),
            stageTankReserve: Precision.round(this.appSettings.defaultStageTankReserve),
            icdIgnored: false,
            densityIgnored: false,
            noDecoIgnored: false,
            missingAirBreak: false,
            hideBeyondCertifications: true
        });
        this.selectCertification();
        this.patchLimits({});
    }

    private reLoad(): void {
        // the ignored issues don't have to be reloaded, since they are not affected by normalization
        this.settingsForm.patchValue({
            maxDensity: this.maxDensity,
            primaryTankReserve: this.primaryTankReserve,
            stageTankReserve: this.stageTankReserve,
            certMaxDepth: this.certifications.toForm(this.appSettings.certificationLimits).maxDepth
        });
    }

    private patchLimits(limits: CertificationLimits): void {
        const values = this.certifications.toForm(limits);
        this.settingsForm.patchValue({
            certMaxDepth: values.maxDepth,
            certMaxDecoTime: values.maxDecoTime,
            certGasLimit: values.gasLimit,
            certCcrAllowed: values.ccrAllowed
        });
        this.limitControls.forEach(c => c.markAsDirty());
    }

    private loadState(): void {
        // nothing to do
    }

    private saveState(): void {
        this.viewStates.saveView<ViewState>({
            // Not implemented saving of form values, only to be able navigate to the view
            id:  KnownViews.settings,
        });
    }
}
