import { ChangeDetectorRef, Component, Input, OnInit } from '@angular/core';
import { FormArray, FormControl, NonNullableFormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { takeUntil } from 'rxjs';
import { Precision } from 'scuba-physics';
import { faLayerGroup, faPlus, faMinus, faRotateLeft } from '@fortawesome/free-solid-svg-icons';
import { InputControls } from '../../shared/inputcontrols';
import { Level, TankBound } from '../../shared/models';
import { Streamed } from '../../shared/streamed';
import { RangeConstants, UnitConversion } from '../../shared/UnitConversion';
import { ValidatorGroups } from '../../shared/ValidatorGroups';
import { DiveSchedules } from '../../shared/dive.schedules';
import { ReloadDispatcher } from '../../shared/reloadDispatcher';
import { DepthsService } from '../../shared/depths.service';
import { CardHeaderComponent } from '../../card-header/card-header.component';

import { SurfaceIntervalComponent } from '../surface-interval/surface-interval.component';
import { MdbAccordionModule } from 'mdb-angular-ui-kit/accordion';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { MdbDropdownModule } from 'mdb-angular-ui-kit/dropdown';
import { MdbFormsModule } from 'mdb-angular-ui-kit/forms';
import { MaskitoDirective } from '@maskito/angular';
import { maskitoTime } from '@maskito/kit';
import { TranslatePipe } from '@ngx-translate/core';
import { LocaleNumberPipe } from '../../pipes/locale-number.pipe';
import { CertificationWarningComponent } from '../../certification-warning/certification-warning.component';

interface LevelRow {
    duration: FormControl<number>;
    endDepth: FormControl<number>;
}

interface DepthsForm {
    surfaceInterval: FormControl<string | null>;
    levels: FormArray<FormGroup<LevelRow>>;
}

@Component({
    selector: 'app-depths-complex',
    templateUrl: './depths-complex.component.html',
    styleUrls: ['./depths-complex.component.scss'],
    imports: [
        CertificationWarningComponent,
        CardHeaderComponent,
        ReactiveFormsModule,
        SurfaceIntervalComponent,
        MdbAccordionModule,
        FaIconComponent,
        MdbDropdownModule,
        LocaleNumberPipe,
        TranslatePipe,
        MdbFormsModule,
        MaskitoDirective
    ]
})
export class DepthsComplexComponent extends Streamed implements OnInit {
    @Input() public rootForm!: FormGroup;
    public cardIcon = faLayerGroup;
    public addIcon = faPlus;
    public removeIcon = faMinus;
    public resetIcon = faRotateLeft;
    public readonly maskitoTimeOptions = maskitoTime({
        mode: 'HH:MM',
        timeSegmentMaxValues: { hours: 48 }
    });
    public complexForm!: FormGroup<DepthsForm>;
    /** Not part of the form, so its invalid value doesn't block editing of the levels and the surface interval */
    public readonly rockBottomControl = new FormControl<string | null>(null);

    constructor(
        private fb: NonNullableFormBuilder,
        private validators: ValidatorGroups,
        public units: UnitConversion,
        private schedules: DiveSchedules,
        public dispatcher: ReloadDispatcher,
        private cd: ChangeDetectorRef) {
        super();
        this.rootForm = this.fb.group({});
    }

    public get ranges(): RangeConstants {
        return this.units.ranges;
    }

    public get isFirstDive(): boolean {
        return this.schedules.selected.isFirst;
    }

    public get minimumSegments(): boolean {
        return this.depths.minimumSegments;
    }

    // only to get their label, formatted in the tankLabel
    public get tanks(): TankBound[] {
        return this.schedules.selectedTanks.enabledTanks;
    }

    public get levelControls(): FormArray<FormGroup<LevelRow>> {
        return this.complexForm.controls.levels;
    }

    public get depths(): DepthsService {
        return this.schedules.selectedDepths;
    }

    /** Time of the deepest point as HH:MM, shown while no custom time is defined */
    public get rockBottomPlaceholder(): string {
        return this.depths.rockBottomPlaceholder;
    }

    public get rockBottomInvalid(): boolean {
        const control = this.rockBottomControl;
        return InputControls.isControlInvalid(control) || !this.depths.rockBottomTimeValid;
    }

    private get surfaceInterval(): string | null {
        return this.schedules.selected.surfaceIntervalText;
    }

    public rockBottomChanged(): void {
        const control = this.rockBottomControl;
        if (control.invalid) {
            return;
        }

        this.depths.setRockBottomTimeText(control.value);
    }

    public resetRockBottomTime(): void {
        this.depths.resetRockBottomTime();
        this.rockBottomControl.reset(null);
    }

    public depthItemInvalid(index: number): boolean {
        const level = this.levelControls.at(index);
        const endDepth = level.controls.endDepth;
        return InputControls.isControlInvalid(endDepth);
    }

    public durationItemInvalid(index: number): boolean {
        const level = this.levelControls.at(index);
        const duration = level.controls.duration;
        return InputControls.isControlInvalid(duration);
    }

    public startDepth(index: number): number {
        return this.levelAt(index).startDepth;
    }

    public labelFor(index: number): string {
        const level = this.levelAt(index);
        return `${level.startDepth}-${level.endDepth} ${this.units.length} ${level.duration} min`;
    }

    public tankLabelFor(index: number): string {
        return this.levelAt(index).tankLabel;
    }

    public assignTank(index: number, tank: TankBound): void {
        const level = this.levelAt(index);
        this.depths.assignTank(level, tank);
    }

    public ngOnInit(): void {
        this.rockBottomControl.setValidators(this.validators.rockBottomTime(() => this.depths.rockBottomMaxTime));
        this.rockBottomControl.setValue(this.depths.rockBottomTimeText);
        this.complexForm = this.fb.group({
            surfaceInterval: [this.surfaceInterval, this.validators.surfaceInterval()],
            levels: this.fb.array(this.createLevelControls())
        });

        // for simple view, this is also kicked of when switching to simple view
        this.dispatcher.selectedChanged$.pipe(takeUntil(this.unsubscribe$))
            .subscribe(() => {
                this.reload();
            });

        this.dispatcher.depthsReloaded$.pipe(takeUntil(this.unsubscribe$))
            .subscribe((source: DepthsService) => {
                if(this.depths === source) {
                    this.reload();
                }
            });


        this.rootForm.addControl('depths', this.complexForm);
    }

    public addLevel(): void {
        if (this.rootForm.invalid) {
            return;
        }

        this.depths.addSegment();
        const index = this.depths.levels.length - 1;
        const newLevel = this.levelAt(index);
        const levelControls = this.createLevelControl(newLevel);
        this.levelControls.push(levelControls);
        this.rockBottomControl.updateValueAndValidity();
    }

    public removeLevel(index: number): void {
        if (this.rootForm.invalid || !this.minimumSegments) {
            return;
        }

        const level = this.levelAt(index);
        this.depths.removeSegment(level);
        this.levelControls.removeAt(index);
        this.rockBottomControl.updateValueAndValidity();
    }

    public extendDepth(): void {
        this.depths.extendDeepestDepth();
    }

    public extendDuration(): void {
        this.depths.extendDeepestDuration();
    }

    public extendDepthAndDuration(): void {
        this.depths.extendDeepestDepthAndDuration();
    }

    public levelChanged(index: number): void {
        if (this.rootForm.invalid) {
            return;
        }

        const level = this.levelAt(index);
        const levelControl = this.levelControls.at(index);
        const levelValue = levelControl.value;
        level.duration = Number(levelValue.duration);
        level.endDepth = Number(levelValue.endDepth);
        this.depths.levelChanged();
        this.rockBottomControl.updateValueAndValidity();
    }

    private reload(): void {
        this.complexForm.patchValue({
            surfaceInterval: this.surfaceInterval
        });
        this.rockBottomControl.setValue(this.depths.rockBottomTimeText);
        this.reloadLevelControls();
        // reload comes from outside of this component (e.g. url, other dive or applied duration), the rebuilt form controls are not signals
        this.cd.markForCheck();
    }

    /** Keeps the existing rows, otherwise the whole collection is recreated by the view, e.g. when switching the selected dive. */
    private reloadLevelControls(): void {
        const levels = this.depths.levels;
        while (this.levelControls.length > levels.length) {
            this.levelControls.removeAt(this.levelControls.length - 1);
        }

        levels.forEach((level, index) => {
            if (index < this.levelControls.length) {
                this.resetLevelControl(this.levelControls.at(index), level);
            } else {
                this.levelControls.push(this.createLevelControl(level));
            }
        });
    }

    private resetLevelControl(control: FormGroup<LevelRow>, level: Level): void {
        control.reset({
            duration: Precision.round(level.duration, 1),
            endDepth: Precision.round(level.endDepth, 1)
        });

        // loaded values (e.g. from url) may already be out of range, show the validation immediately
        if (control.invalid) {
            control.markAllAsTouched();
        }
    }

    private createLevelControls(): FormGroup<LevelRow>[] {
        const created: FormGroup<LevelRow>[] = [];
        for (const level of this.depths.levels) {
            const newControl = this.createLevelControl(level);
            created.push(newControl);
        }

        return created;
    }

    private createLevelControl(level: Level): FormGroup<LevelRow> {
        const created = this.fb.group({
            duration: [Precision.round(level.duration, 1), this.validators.duration],
            endDepth: [Precision.round(level.endDepth, 1), this.validators.depthFromSurface]
        });

        // loaded values (e.g. from url) may already be out of range, show the validation immediately
        if (created.invalid) {
            created.markAllAsTouched();
        }

        return created;
    }

    private levelAt(index: number): Level {
        return this.depths.levels[index];
    }
}
