import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import {
    NonNullableFormBuilder, FormGroup, FormControl, ReactiveFormsModule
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
import {
    Agency, Capabilities, Certification, CertificationCatalog, Precision
} from 'scuba-physics';
import { ReloadDispatcher } from '../shared/reloadDispatcher';
import { ViewState } from '../shared/views.model';
import { KnownViews } from '../shared/viewStates';
import { CardHeaderComponent } from '../card-header/card-header.component';
import { MdbCheckboxModule } from 'mdb-angular-ui-kit/checkbox';
import { MdbFormsModule } from 'mdb-angular-ui-kit/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageDropdownComponent } from '../language-dropdown/language-dropdown.component';
import { CertificationsService } from '../shared/certifications.service';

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
        LanguageDropdownComponent
    ]
})
export class AppSettingsComponent implements OnInit {
    public readonly flagIcon = faFlag;
    public readonly diverIcon = faUserCog;
    public readonly agencies = CertificationCatalog.agencies();

    public settingsForm!: FormGroup<{
        imperialUnits: FormControl<boolean>;
        maxDensity: FormControl<number>;
        primaryTankReserve: FormControl<number>;
        stageTankReserve: FormControl<number>;
        icdIgnored: FormControl<boolean>;
        densityIgnored: FormControl<boolean>;
        noDecoIgnored: FormControl<boolean>;
        missingAirBreak: FormControl<boolean>;
        certifications: FormControl<string[]>;
        hideBeyondCertifications: FormControl<boolean>;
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
        private certifications: CertificationsService,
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

    public get selectedCertifications(): string[] {
        return this.settingsForm.controls.certifications.value;
    }

    /** Most permissive capabilities of the current, not yet applied, form selection */
    public get capabilities(): Capabilities {
        return this.certifications.capabilitiesFor(this.selectedCertifications);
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

    public ngOnInit(): void {
        // we can't use view state here, because wouldn't be able to see the current state
        // see also use method

        this.settingsForm = this.formBuilder.group({
            imperialUnits: [this.units.imperialUnits, this.validators.required],
            maxDensity: [this.maxDensity, this.validators.maxDensity],
            primaryTankReserve: [this.primaryTankReserve, this.validators.tankPressure],
            stageTankReserve: [this.stageTankReserve, this.validators.tankPressure],
            densityIgnored: [this.appSettings.densityIgnored, this.validators.required],
            icdIgnored: [this.appSettings.icdIgnored, this.validators.required],
            noDecoIgnored: [this.appSettings.noDecoIgnored, this.validators.required],
            missingAirBreak: [this.appSettings.missingAirBreakIgnored, this.validators.required],
            certifications: [this.appSettings.certifications],
            hideBeyondCertifications: [this.appSettings.hideBeyondCertifications, this.validators.required]
        });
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
        this.appSettings.certifications = newValues.certifications ?? [];
        this.appSettings.hideBeyondCertifications = Boolean(newValues.hideBeyondCertifications);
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
            certifications: [],
            hideBeyondCertifications: true
        });
    }

    public certificationsOf(agency: Agency): Certification[] {
        return CertificationCatalog.byAgency(agency);
    }

    public agencyName(agency: Agency): string {
        return CertificationCatalog.agencyName(agency);
    }

    public isCertificationSelected(id: string): boolean {
        return this.selectedCertifications.includes(id);
    }

    public certificationToggled(id: string, event: Event): void {
        const selected = (event.target as HTMLInputElement).checked;
        const ids = this.certifications.toggled(this.selectedCertifications, id, selected);
        this.settingsForm.controls.certifications.setValue(ids);
    }

    public maxDepthDisplay(meters: number): number {
        return Precision.round(this.units.fromMeters(meters));
    }

    public o2Percent(fraction: number): number {
        return Precision.round(fraction * 100);
    }

    private reLoad(): void {
        // the ignored issues don't have to be reloaded, since they are not affected by normalization
        this.settingsForm.patchValue({
            maxDensity: this.maxDensity,
            primaryTankReserve: this.primaryTankReserve,
            stageTankReserve: this.stageTankReserve,
        });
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
