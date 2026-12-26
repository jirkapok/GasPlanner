import { AfterViewInit, Component, ViewChild } from '@angular/core';
import { takeUntil } from 'rxjs';
import {
    faSlidersH, faShareFromSquare, faExclamationTriangle, faQrcode
} from '@fortawesome/free-solid-svg-icons';
import { MdbTabChange, MdbTabsComponent } from 'mdb-angular-ui-kit/tabs';

import { GasToxicity, Ceiling, CircuitType } from 'scuba-physics';
import { DiveResults } from '../../shared/diveresults';
import { TankBound } from '../../shared/models';
import { UnitConversion } from '../../shared/UnitConversion';
import { Streamed } from '../../shared/streamed';
import { DepthsService } from '../../shared/depths.service';
import { ViewSwitchService } from '../../shared/viewSwitchService';
import { DiveSchedules } from '../../shared/dive.schedules';
import { TextConstants } from '../../shared/TextConstants';
import { ReloadDispatcher } from '../../shared/reloadDispatcher';
import { ShareDiveService } from '../../shared/ShareDiveService';
import { CardHeaderComponent } from '../../card-header/card-header.component';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { MdbTabsModule } from 'mdb-angular-ui-kit/tabs';
import { CalculatingComponent } from '../../controls/calculating/calculating.component';
import { TankChartComponent } from '../tank-chart/tank-chart.component';
import { DiveIssuesComponent } from '../dive-issues/dive-issues.component';
import { DurationPipe } from '../../pipes/duration.pipe';
import { LocaleNumberPipe } from '../../pipes/locale-number.pipe';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../shared/language.service';
import { PreferencesStore } from '../../shared/preferencesStore';
import { MdbFormsModule } from 'mdb-angular-ui-kit/forms';
import { GasChartComponent } from '../gas-chart/gas-chart.component';
import { ExportDropdownComponent } from '../export-dropdown/export-dropdown.component';

@Component({
    selector: 'app-diveinfo',
    templateUrl: './diveinfo.component.html',
    styleUrls: ['./diveinfo.component.scss'],
    imports: [
        CardHeaderComponent,
        FaIconComponent,
        MdbTabsModule,
        MdbFormsModule,
        CalculatingComponent,
        TankChartComponent,
        GasChartComponent,
        DiveIssuesComponent,
        ExportDropdownComponent,
        LocaleNumberPipe,
        DurationPipe,
        TranslatePipe
    ]
})
export class DiveInfoComponent extends Streamed implements AfterViewInit {
    @ViewChild('tabs') public tabs: MdbTabsComponent | undefined;
    public icon = faSlidersH;
    public iconShare = faShareFromSquare;
    public readonly qrCodeIcon = faQrcode;
    public readonly warnIcon = faExclamationTriangle;
    private lastSelected = 0;
    private readonly issuesTabIndex = 2;

    constructor(
        private shareDive: ShareDiveService,
        private viewSwitch: ViewSwitchService,
        public units: UnitConversion,
        private dispatcher: ReloadDispatcher,
        private schedules: DiveSchedules,
        private languages: LanguageService,
        private preferences: PreferencesStore) {
        super();

        this.dispatcher.infoCalculated$.pipe(takeUntil(this.unsubscribe$))
            .subscribe((diveId)=> {
                this.checkIssuesTab(diveId);
            });
    }

    public get isComplex(): boolean {
        return this.viewSwitch.isComplex;
    }

    public get inLiters(): boolean {
        return this.viewSwitch.consumptionInLiters;
    }

    public get showNotEnoughGas(): boolean {
        return this.inLiters ? this.dive.notEnoughGasByGas : this.dive.notEnoughGas;
    }

    public get tanks(): TankBound[] {
        return this.schedules.selectedTanks.enabledTanks;
    }

    /** Rebreather dives show the consumed tanks grouped to rebreather and bailout tanks */
    public get isRebreather(): boolean {
        return this.schedules.selected.circuit !== CircuitType.oc;
    }

    /** Closed circuit rebreather tanks are diluent and oxygen, pSCR tanks are supply */
    public get isClosedCircuit(): boolean {
        const circuit = this.schedules.selected.circuit;
        return circuit === CircuitType.mccr || circuit === CircuitType.eccr;
    }

    public get rebreatherTanks(): TankBound[] {
        return this.schedules.selected.rebreatherTanks;
    }

    public get bailoutTanks(): TankBound[] {
        return this.schedules.selected.bailoutTanks;
    }

    public get noDeco(): number {
        return this.dive.noDecoTime;
    }

    public get showApply(): boolean {
        return !this.isComplex && this.dive.calculated;
    }

    public get averageDepth(): number {
        return this.units.fromMeters(this.dive.averageDepth);
    }

    public get highestDensity(): number {
        const density = this.dive.highestDensity.density;
        return this.units.fromGramPerLiter(density);
    }

    public get densityText(): string {
        const gas = this.dive.highestDensity.gas.name;
        const depth = this.units.fromMeters(this.dive.highestDensity.depth);
        return `${gas} at ${depth} ${this.units.length}`;
    }

    public get cnsText(): string {
        if(this.dive.cns >= 1000) {
            return TextConstants.cnsOverOneThousand;
        }

        return this.languages.formatNumber(this.dive.cns, '1.0-0');
    }

    public get surfaceGradient(): number {
        return this.dive.surfaceGradient * 100;
    }

    public get offgasingStartTime(): number {
        return this.dive.offgasingStartTime;
    }

    public get offgasingStartDepth(): number {
        return this.dive.offgasingStartDepth;
    }

    public get dive(): DiveResults {
        return this.schedules.selectedResult;
    }

    public get toxicity(): GasToxicity {
        return this.schedules.selectedToxicity;
    }

    public get maxCeiling(): Ceiling | undefined {
        return this.dive.maxCeiling;
    }

    public get showHighestCeiling(): boolean {
        const maxCeilingDepth = this.maxCeiling?.depth ?? 0;
        return maxCeilingDepth > 0;
    }

    private get depthsService(): DepthsService {
        return this.schedules.selectedDepths;
    }

    public ngAfterViewInit(): void {
        this.tabs?.activeTabChange.pipe(takeUntil(this.unsubscribe$))
            .subscribe((e: MdbTabChange) => {
                this.selectedChanged(e);
            });
    }

    public applyMaxDuration(): void {
        this.depthsService.applyMaxDuration();
    }

    public applyNdlDuration(): void {
        this.depthsService.applyNdlDuration();
    }

    public sharePlan(): void {
        void this.shareDive.sharePlan();
    }

    public sharePlanQrCode(): void {
        this.shareDive.sharePlanQrCode();
    }

    public switchInLiters(): void {
        // both consumptions are already calculated, no need to trigger calculation
        this.viewSwitch.switchConsumption();
        this.preferences.save();
    }

    private selectedChanged(e: MdbTabChange): void {
        this.lastSelected = e.index;
    }

    private checkIssuesTab(diveId: number | undefined) {
        const selectedDive = this.schedules.selected;
        if (selectedDive.id === diveId &&
            (selectedDive.diveResult.hasErrorEvent || selectedDive.diveResult.hasWarningEvent) &&
            (this.lastSelected === 0 || (!selectedDive.diveResult.notEnoughGas && this.lastSelected === 1))) {
            this.tabs?.setActiveTab(this.issuesTabIndex);
        }
    }
}
