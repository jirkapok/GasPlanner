import { Component, OnDestroy, OnInit, ChangeDetectorRef, WritableSignal, effect, signal, untracked } from '@angular/core';
import { takeUntil } from 'rxjs';
import type * as Plotly from 'plotly.js-dist';
import { faChartArea, faFire, faThumbsUp } from '@fortawesome/free-solid-svg-icons';
import { CircuitType, TissueOverPressures } from 'scuba-physics';
import { DiveResults } from '../../shared/diveresults';
import { SelectedWaypoint } from '../../shared/selectedwaypointService';
import { Streamed } from '../../shared/streamed';
import { DiveSchedules } from '../../shared/dive.schedules';
import { ReloadDispatcher } from '../../shared/reloadDispatcher';
import {
    ChartPlotter, ChartPlotterFactory, DiveTracesBuilder, ChartLegendColors
} from '../../shared/chartPlotter';
import { UnitConversion } from '../../shared/UnitConversion';
import { ResamplingService } from '../../shared/ResamplingService';
import { WayPoint } from '../../shared/wayPoint';
import { HeatMapPlotter } from '../../shared/heatMapPlotter';
import { SubViewStorage } from '../../shared/subViewStorage';
import { WorkersFactoryCommon } from '../../shared/serial.workers.factory';
import { RestIntervalTissues } from '../../shared/restIntervalTissues';
import { CardHeaderComponent } from '../../card-header/card-header.component';
import { NgClass } from '@angular/common';
import { ChartLegendValues } from '../../shared/chartLegendValues';
import { ChartLegendComponent } from '../../controls/chart-legend/chart-legend.component';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { CalculatingComponent } from '../../controls/calculating/calculating.component';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { RestIntervalComponent } from '../rest-interval/rest-interval.component';

@Component({
    selector: 'app-profilechart',
    templateUrl: './profilechart.component.html',
    styleUrls: ['./profilechart.component.scss'],
    imports: [CardHeaderComponent, NgClass, FaIconComponent, CalculatingComponent, TranslatePipe, ChartLegendComponent,
        RestIntervalComponent]
})
export class ProfileChartComponent extends Streamed implements OnInit, OnDestroy {
    public readonly profileIcon = faChartArea;
    public readonly emergencyIcon = faThumbsUp;
    public readonly heatmapIcon = faFire;
    public showHeatMap = false;
    public legendValues: ChartLegendValues | undefined;
    public readonly legendColors: ChartLegendColors;
    /** in seconds, used only for the heatmap and depth line after the dive */
    protected readonly restInterval: WritableSignal<number>;
    private readonly elementName = 'diveplot';
    private readonly heatMapElementName = 'heatmapplot';
    private plotter: ChartPlotter;
    private heatmapPlotter: HeatMapPlotter;
    private profileTraces: DiveTracesBuilder;
    private initialized = false;
    private heatMapTissues: RestIntervalTissues;

    constructor(
        units: UnitConversion,
        resampling: ResamplingService,
        private selectedWaypoint: SelectedWaypoint,
        private dispatcher: ReloadDispatcher,
        private schedules: DiveSchedules,
        private translate: TranslateService,
        private cd: ChangeDetectorRef,
        private viewStore: SubViewStorage,
        workers: WorkersFactoryCommon) {
        super();

        this.restInterval = signal(this.viewStore.restInterval);

        const chartPlotterFactory = new ChartPlotterFactory(resampling, units, key => this.translate.instant(key) as string);
        this.profileTraces = chartPlotterFactory.withNamePrefix(null)
            .withRestInterval(() => this.restInterval())
            .withoutHoverLabels()
            .withRebreather(() => this.schedules.selected.circuit !== CircuitType.oc)
            .create(() => this.dive);
        this.legendColors = this.profileTraces.legendColors;
        this.plotter = new ChartPlotter(this.elementName, () => this.profileTraces.chartEnd, chartPlotterFactory, this.profileTraces);
        this.heatmapPlotter = new HeatMapPlotter(this.heatMapElementName);
        this.heatMapTissues = new RestIntervalTissues(workers.createRestIntervalWorker());

        this.dispatcher.wayPointsCalculated$.pipe(takeUntil(this.unsubscribe$))
            .subscribe((diveId?: number) => {
                if (this.schedules.selected.id === diveId) {
                    this.plotProfile();
                    this.plotlyHoverLeave();
                }
            });

        this.dispatcher.infoCalculated$.pipe(takeUntil(this.unsubscribe$))
            .subscribe((diveId?: number) => {
                if (this.schedules.selected.id === diveId) {
                    void this.plotAllCharts();
                    this.plotlyHoverLeave();
                }
            });

        // touch devices don't always send unhover, so hovered values would be stale
        this.dispatcher.selectedChanged$.pipe(takeUntil(this.unsubscribe$))
            .subscribe(() => {
                void this.plotAllCharts();
                this.plotlyHoverLeave();
            });
        this.selectedWaypoint.selectedChanged.pipe(takeUntil(this.unsubscribe$))
            .subscribe((wayPoint) => this.selectWayPoint(wayPoint));
        this.translate.onLangChange.pipe(takeUntil(this.unsubscribe$))
            .subscribe(() => {
                void this.plotAllCharts();
                this.plotlyHoverLeave();
            });

        effect(() => {
            const restInterval = this.restInterval();
            untracked(() => this.restIntervalChanged(restInterval));
        });

        // the rest interval tissues are appended later by background task
        effect(() => {
            const tissues = this.heatMapTissues.overPressures();
            untracked(() => this.plotHeatMap(tissues));
        });
    }

    public get profileCalculated(): boolean {
        return this.dive.profileCalculated;
    }

    /** Since ceilings are calculated in dive info task */
    public get infoCalculated(): boolean {
        return this.dive.diveInfoCalculated;
    }

    public get showEmergencyAscent(): boolean {
        return this.profileTraces.showEmergencyAscent;
    }

    public get emergencyTraceNameKey(): string {
        return this.profileTraces.emergencyTraceNameKey;
    }

    private get dive(): DiveResults {
        return this.schedules.selected.diveResult;
    }

    public ngOnInit(): void {
        this.initialized = true;
        // the chart element receives events only after Plotly was loaded and plotted it
        void this.plotAllCharts().then(() => this.hookChartEvents());
    }

    public override ngOnDestroy(): void {
        this.heatMapTissues.dispose();
        super.ngOnDestroy();
    }

    public plotlyHover(data: Plotly.PlotMouseEvent): void {
        // first data is the dive profile chart, x value is the timestamp as string
        const timeStampValue: string = data.points[0].x?.toString() ?? '';
        this.selectedWaypoint.selectedTimeStamp = timeStampValue;
        this.legendValues = ChartLegendValues.fromPoints(data.points);
        this.cd.markForCheck();
    }

    public switchHeatMap(): void {
        this.showHeatMap = !this.showHeatMap;
        // applies pending template changes first, because Plotly can't size hidden plot elements
        this.cd.detectChanges();
        void this.plotAllCharts();
    }

    public switchEmergencyAscent(): void {
        this.profileTraces.showEmergencyAscent = !this.profileTraces.showEmergencyAscent;
        void this.plotAllCharts();
        this.plotlyHoverLeave();
    }

    public plotlyHoverLeave(): void {
        this.selectedWaypoint.selectedTimeStamp = '';
        this.selectWayPoint(undefined);
        this.legendValues = undefined;
        this.cd.markForCheck();
    }

    private restIntervalChanged(restInterval: number): void {
        // the chart element exists only after the component was initialized
        if (!this.initialized || restInterval === this.viewStore.restInterval) {
            return;
        }

        this.viewStore.restInterval = restInterval;
        void this.plotAllCharts();
    }

    private selectWayPoint(wayPoint: WayPoint | undefined) {
        // the bailout table can select emergency ascent way points, which are in the chart only when its bailout line is shown
        const isHidden = wayPoint !== undefined && !this.showEmergencyAscent && this.dive.emergencyAscent.includes(wayPoint);
        void this.plotter.plotCursors(isHidden ? undefined : wayPoint);
    }

    private plotProfile(): void {
        void this.plotter.plotProfileChartsOnly();
        // drops running calculation of the previous profile, its heat map is shown until the new one is calculated
        this.heatMapTissues.cancel();
    }

    private plotAllCharts(): Promise<void> {
        const plotted = this.plotter.plotAllCharts();

        // calculating the rest interval tissues is expensive, so only when shown
        if (this.showHeatMap) {
            const altitude = this.schedules.selected.optionsService.altitude;
            this.heatMapTissues.calculate(this.dive, altitude, this.restInterval());
        }

        return plotted;
    }

    private plotHeatMap(tissueOverPressures: TissueOverPressures[]): void {
        // the heat map element exists only after the component was initialized
        if (this.initialized && this.showHeatMap) {
            void this.heatmapPlotter.plotHeatMap(tissueOverPressures);
        }
    }

    private hookChartEvents(): void {
        const chartElement = document.getElementById(this.elementName) as Plotly.PlotlyHTMLElement | null;
        // navigation destroyed the chart, before lazy loaded Plotly drew it
        if (chartElement === null) {
            return;
        }

        // Plotly events are outside Angular events, so they have to schedule the change detection
        chartElement.on('plotly_hover', (e: Plotly.PlotMouseEvent) => {
            this.plotlyHover(e);
            this.cd.markForCheck();
        });
        chartElement.on('plotly_click', (e: Plotly.PlotMouseEvent) => {
            this.plotlyHover(e);
            this.cd.markForCheck();
        });
        chartElement.on('plotly_unhover', () => {
            this.plotlyHoverLeave();
            this.cd.markForCheck();
        });
    }
}
