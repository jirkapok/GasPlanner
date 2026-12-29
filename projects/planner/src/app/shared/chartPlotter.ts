import type * as Plotly from 'plotly.js-dist';
import { PlotlyLoader } from './plotly.loader';
import _ from 'lodash';
import { UnitConversion } from './UnitConversion';
import { ResamplingService } from './ResamplingService';
import { DiveResults } from './diveresults';
import { DateFormats } from './formaters';
import { Ceiling, Segment, StandardGases } from 'scuba-physics';
import { WayPoint } from './wayPoint';
import { BoundEvent } from './models';

/** Layout which always defines both axes, so they can be updated without null checks */
type ChartLayout = Partial<Plotly.Layout> & Required<Pick<Plotly.Layout, 'xaxis' | 'yaxis'>>;

/** Last segment of every trace uid, identifies the trace in hover events */
export enum TraceKind {
    averageDepth = 'averageDepth',
    depth = 'depth',
    emergency = 'emergency',
    ceiling = 'ceiling',
    events = 'events'
}

/** Colors of the chart traces used by the chart legend */
export interface ChartLegendColors {
    depth: string;
    averageDepth: string;
    ceiling: string;
    emergency: string;
    event: string;
}

/** Cant be Injectable because is builder pattern which keeps state from last configuration */
export class ChartPlotterFactory {
    public static readonly depthLineColorA = 'rgb(31, 119, 180)';
    public static readonly depthLineColorB = 'rgb(18, 145, 59)';
    public static readonly ceilingLineColorB = 'rgb(252, 175, 103)';
    public static readonly eventFillColorB = 'rgb(0, 150, 60)';
    public static readonly averageDepthColorB = 'rgb(105, 181, 120)';
    private namePrefixKey: string | null = null;
    private averageDepthLineColor = 'rgb(62, 157, 223)';
    private ceilingLineColor = 'rgb(255, 160, 73)';
    private eventLineColor = 'rgba(31, 119, 180, 0.7)';
    private eventFillColor = 'rgba(31, 119, 180, 0.5)';
    private depthLineColor = ChartPlotterFactory.depthLineColorA;
    private hideHoverLabels = false;
    /** in seconds */
    private timeOffset: () => number;
    /** in seconds */
    private restInterval: () => number;
    private isRebreather: () => boolean;

    constructor(
        private resampling: ResamplingService,
        private units: UnitConversion,
        private translate: (key: string) => string = key => key) {
        this.timeOffset = () => 0;
        this.restInterval = () => 0;
        this.isRebreather = () => false;
    }

    public createOptions(): Partial<Plotly.Config> {
        return {
            displaylogo: false,
            displayModeBar: false,
            responsive: true,
            // staticPlot: true,
            autosizable: true,
            scrollZoom: false,
            editable: false
        };
    }

    public createCursorA(): Partial<Plotly.Shape> {
        return {
            type: 'line',
            // x-reference is assigned to the x-values
            xref: 'x',
            // y-reference is assigned to the plot paper [0,1]
            yref: 'y',
            x0: new Date('2001-06-12 12:30'), // dummy values
            y0: 0,
            x1: new Date('2001-06-12 12:30'),
            y1: 1,
            fillcolor: '#d3d3d3',
            line: {
                color: ChartPlotterFactory.depthLineColorA,
                width: 5
            }
        };
    }

    public createCursorB(): Partial<Plotly.Shape> {
        return {
            type: 'line',
            // x-reference is assigned to the x-values
            xref: 'x',
            // y-reference is assigned to the plot paper [0,1]
            yref: 'y',
            x0: new Date('2001-06-12 12:30'), // dummy values
            y0: 0,
            x1: new Date('2001-06-12 12:30'),
            y1: 1,
            fillcolor: '#d3d3d3',
            line: {
                color: ChartPlotterFactory.depthLineColorB,
                width: 5
            }
        };
    }

    public createLayout(): ChartLayout {
        const layout: ChartLayout = {
            autosize: true,
            showlegend: false,
            xaxis: {
                fixedrange: true,
                title: {
                    text: `${this.translate('profileChart.timeAxisLabel')} [min]`
                }
            },
            yaxis: {
                fixedrange: true,
                autorange: 'reversed',
                title: {
                    text: `${this.translate('profileChart.depthAxisLabel')} [${this.units.length}]`
                }
            },
            margin: { l: 40, r: 10, b: 40, t: 10 },
            // unified box ignores trace hoverinfo 'none', so it would still be drawn
            hovermode: this.hideHoverLabels ? 'x' : 'x unified',
            hoverlabel: {
                bgcolor: 'rgba(200, 200, 200, 0.25)',
                bordercolor: 'rgba(200, 200, 200, 0.25)'
            },
            shapes: []
        };

        if (this.hideHoverLabels) {
            // the same vertical line, which unified hover draws by default
            layout.xaxis.showspikes = true;
            layout.xaxis.spikemode = 'across';
            layout.xaxis.spikedash = 'dot';
            layout.xaxis.spikethickness = 1.5;
            layout.xaxis.spikecolor = '#444';
        }

        return layout;
    }

    /** Translation key (e.g. 'diffResultsTable.profileA') for the trace-name prefix, or null for no prefix. */
    public withNamePrefix(prefixKey: string | null): ChartPlotterFactory {
        this.namePrefixKey = prefixKey;
        return this;
    }

    /** Plotly doesn't draw the hover box, but still fires the hover events */
    public withoutHoverLabels(): ChartPlotterFactory {
        this.hideHoverLabels = true;
        return this;
    }

    public wthAverageDepthColor(color: string): ChartPlotterFactory {
        this.averageDepthLineColor = color;
        return this;
    }

    public wthDepthColor(color: string): ChartPlotterFactory {
        this.depthLineColor = color;
        return this;
    }

    public wthCeilingColor(color: string): ChartPlotterFactory {
        this.ceilingLineColor = color;
        return this;
    }

    public wthEventLineColor(color: string): ChartPlotterFactory {
        this.eventLineColor = color;
        return this;
    }

    public wthEventFillColor(color: string): ChartPlotterFactory {
        this.eventFillColor = color;
        return this;
    }

    /** Set time (x axis) offset in seconds */
    public withTimeOffset(offsetFn: () => number): ChartPlotterFactory {
        this.timeOffset = offsetFn;
        return this;
    }

    /** Set the rest interval in seconds */
    public withRestInterval(intervalFn: () => number): ChartPlotterFactory {
        this.restInterval = intervalFn;
        return this;
    }

    /** Rebreather dives name the emergency ascent bailout */
    public withRebreather(isRebreatherFn: () => boolean): ChartPlotterFactory {
        this.isRebreather = isRebreatherFn;
        return this;
    }

    public create(dive: () => DiveResults): DiveTracesBuilder {
        return new DiveTracesBuilder(
            dive,
            this.resampling,
            this.units,
            this.translate,
            this.timeOffset,
            this.restInterval,
            this.namePrefixKey,
            this.averageDepthLineColor,
            this.depthLineColor,
            this.ceilingLineColor,
            this.eventLineColor,
            this.eventFillColor,
            this.hideHoverLabels,
            this.isRebreather,
        );
    }
}

export class DiveTracesBuilder {
    private static readonly emergencyLineColor = 'rgb(255, 77, 77)';
    public showEmergencyAscent = false;
    private readonly namePrefixKey: string | null = null;
    private readonly averageDepthLineColor: string = 'rgb(62, 157, 223)';
    private readonly depthLineColor: string = 'rgb(31, 119, 180)';
    private readonly ceilingLineColor: string = 'rgb(255, 160, 73)';
    private readonly eventLineColor: string = 'rgba(31, 119, 180, 0.7)';
    private readonly eventFillColor: string = 'rgba(31, 119, 180, 0.5)';

    constructor(
        private dive: () => DiveResults,
        private resampling: ResamplingService,
        private units: UnitConversion,
        private translate: (key: string) => string,
        /** in seconds */
        private timeOffset: () => number,
        /** in seconds */
        private restInterval: () => number,
        namePrefixKey: string | null,
        averageDepthLineColor: string,
        depthLineColor: string,
        ceilingLineColor: string,
        eventLineColor: string,
        eventFillColor: string,
        private hideHoverLabels: boolean,
        private isRebreather: () => boolean,
    ) {
        this.namePrefixKey = namePrefixKey;
        this.averageDepthLineColor = averageDepthLineColor;
        this.depthLineColor = depthLineColor;
        this.ceilingLineColor = ceilingLineColor;
        this.eventLineColor = eventLineColor;
        this.eventFillColor = eventFillColor;
    }

    /** Start of uid of all traces of this builder, distinguishes compared profiles in hover events */
    public get uidPrefix(): string {
        return this.namePrefixKey ? `${this.namePrefixKey}.` : '';
    }

    /** Time in seconds where this dive ends on the chart, including time offset and the rest interval after the dive */
    public get chartEnd(): number {
        const dive = this.dive();
        const restInterval = dive.endsOnSurface ? this.restInterval() : 0;
        return this.timeOffset() + dive.totalDuration + restInterval;
    }

    /** Translation key of the emergency ascent line, bailout for rebreather dives */
    public get emergencyTraceNameKey(): string {
        return this.isRebreather() ? 'profileChart.bailoutTraceName' : 'profileChart.emergencyTraceName';
    }

    public get legendColors(): ChartLegendColors {
        return {
            depth: this.depthLineColor,
            averageDepth: this.averageDepthLineColor,
            ceiling: this.ceilingLineColor,
            emergency: DiveTracesBuilder.emergencyLineColor,
            event: this.eventLineColor
        };
    }

    /** Re-resolved on every trace build so a language switch updates it without recreating the builder. */
    private get namePrefix(): string {
        return this.namePrefixKey ? this.translate(this.namePrefixKey) + ' ' : '';
    }

    public allTraces(): Partial<Plotly.ScatterData>[] {
        const diveResult = this.dive();
        // performance: number of samples shown in chart doesn't speedup the drawing significantly
        const profileTraces = this.profileTraces();
        const ceilings = this.plotCeilings(diveResult.ceilings);
        const events = this.plotEvents(diveResult.events, diveResult.totalDuration);
        const emergencyDepths = this.plotEmergencyDepths(diveResult.emergencyAscent);

        if(this.showEmergencyAscent) {
            return [ ...profileTraces, emergencyDepths, ceilings, events ];
        }

        return [ ...profileTraces, ceilings, events ];
    }

    public profileTraces(): Partial<Plotly.ScatterData>[] {
        const diveResult = this.dive();
        const averageDepths = this.plotAverageDepth(diveResult.profile);
        const depths = this.plotDepths(diveResult.wayPoints);
        return [averageDepths, depths];
    }

    private plotAverageDepth(profile: Segment[]): Partial<Plotly.ScatterData> {
        const resampleAverageDepth = this.resampling.resampleAverageDepth(profile);

        return this.identify(TraceKind.averageDepth, {
            x: this.applyTimeOffset(resampleAverageDepth.xValues),
            y: resampleAverageDepth.yValues,
            type: 'scatter',
            line: {
                dash: <Plotly.Dash>'dot'
            },
            name: this.namePrefix + this.translate('profileChart.avgDepthTraceName'),
            marker: {
                color: this.averageDepthLineColor
            },
            hovertemplate: `%{y:.2f}  ${this.units.length}`
        });
    }

    private plotDepths(wayPoints: WayPoint[]): Partial<Plotly.ScatterData> {
        const resampled = this.resampling.resampleWaypoints(this.applyRestInterval(wayPoints));

        return this.identify(TraceKind.depth, {
            x: this.applyTimeOffset(resampled.xValues),
            y: resampled.yValues,
            type: 'scatter',
            name: this.namePrefix + this.translate('profileChart.depthTraceName'),
            marker: {
                color: this.depthLineColor
            },
            hovertemplate: `%{y:.2f}  ${this.units.length}`
        });
    }

    private plotEmergencyDepths(wayPoints: WayPoint[]): Partial<Plotly.ScatterData> {
        const resampled = this.resampling.resampleWaypoints(this.applyRestInterval(wayPoints));

        return this.identify(TraceKind.emergency, {
            x: this.applyTimeOffset(resampled.xValues),
            y: resampled.yValues,
            type: 'scatter',
            name: this.namePrefix + this.translate(this.emergencyTraceNameKey),
            line: {
                dash: <Plotly.Dash>'dash'
            },
            marker: {
                color: DiveTracesBuilder.emergencyLineColor
            },
            hovertemplate: `%{y:.2f}  ${this.units.length}`
        });
    }

    private plotCeilings(ceilings: Ceiling[]): Partial<Plotly.ScatterData> {
        const resampled = this.resampling.resampleCeilings(ceilings);

        const dataCeilings = {
            x: this.applyTimeOffset(resampled.xValues),
            y: resampled.yValues,
            type: <Plotly.TraceType>'scatter',
            fill: 'tozeroy',
            name: this.namePrefix + this.translate('profileChart.ceilingTraceName'),
            marker: {
                color: this.ceilingLineColor
            },
            hovertemplate: `%{y:.2f}  ${this.units.length}`
        };

        return this.identify(TraceKind.ceiling, <Partial<Plotly.ScatterData>>dataCeilings);
    }

    private plotEvents(events: BoundEvent[], totalDuration: number): Partial<Plotly.ScatterData> {
        const resampled = this.resampling.convertEvents(events, totalDuration);

        const dataEvents = {
            x: this.applyTimeOffset(resampled.xValues),
            y: resampled.yValues,
            labels: resampled.labels,
            text: resampled.labels,
            type: <Plotly.TraceType>'scatter',
            mode: 'text+markers',
            fill: 'tozeroy',
            name: this.namePrefix + this.translate('profileChart.eventTraceName'),
            hovertemplate: '%{text}',
            texttemplate: '%{text}',
            // plotly supports position per point, but typings allow only single value
            textposition: <Plotly.ScatterData['textposition']><unknown>resampled.textPositions,
            fillcolor: 'rgba(0, 0, 0, 0)',
            marker: {
                color: this.eventFillColor,
                size: 8,
                // symbol: 'bowtie-open', // https://plotly.com/javascript/reference/#box-marker-symbol
                line: {
                    color: this.eventLineColor,
                    width: 2
                }
            },
            showlegend: false
        };

        return this.identify(TraceKind.events, <Partial<Plotly.ScatterData>>dataEvents);
    }

    private identify(kind: TraceKind, trace: Partial<Plotly.ScatterData>): Partial<Plotly.ScatterData> {
        trace.uid = this.uidPrefix + kind;

        if (this.hideHoverLabels) {
            trace.hoverinfo = 'none';
            // takes precedence over hoverinfo
            delete trace.hovertemplate;
        }

        return trace;
    }

    private applyTimeOffset(timestamps: Date[]): Date[] {
        const millisecondsOffset = this.timeOffset() * 1000;
        return timestamps.map(date =>
            new Date(date.getTime() + millisecondsOffset)
        );
    }

    private applyRestInterval(waypoints: WayPoint[]) {
        const lastWaypoint = waypoints.at(-1);
        if (!lastWaypoint || !this.dive().endsOnSurface) {
            return waypoints;
        }

        const segment = new Segment(0, 0, StandardGases.air, this.restInterval());
        const surfaceWaypoint = lastWaypoint.toLevel(segment);

        return [...waypoints, surfaceWaypoint];
    }
}

export class ChartPlotter {
    private builders: DiveTracesBuilder[];
    private options: Partial<Plotly.Config>;
    private cursorA: Partial<Plotly.Shape>;
    private cursorB: Partial<Plotly.Shape>;
    private layout: ChartLayout;

    /** Provide traces in reverse order to keep the last on top */
    constructor(public elementName: string,
                private totalDuration: () => number,
                private chartPlotterFactory: ChartPlotterFactory,
                ...traceBuilders: DiveTracesBuilder[]) {
        this.builders = traceBuilders;
        this.cursorA = chartPlotterFactory.createCursorA();
        this.cursorB = chartPlotterFactory.createCursorB();
        this.layout = chartPlotterFactory.createLayout();
        this.options = chartPlotterFactory.createOptions();
    }

    /** The chart component may be destroyed by navigation, before lazy loaded Plotly draws the chart */
    private get chartExists(): boolean {
        return document.getElementById(this.elementName) !== null;
    }

    public plotAllCharts(): Promise<void> {
        return this.plotCharts(b => b.allTraces());
    }

    public plotProfileChartsOnly(): Promise<void> {
        return this.plotCharts(b => b.profileTraces());
    }

    public plotCursors(wayPointA?: WayPoint, wayPointB?: WayPoint): Promise<void> {
        const shapes: Partial<Plotly.Shape>[] = [];

        if (wayPointA) {
            const cursor = structuredClone(this.cursorA);
            this.updateCursor(wayPointA, cursor);
            shapes.push(cursor);
        }
        if (wayPointB) {
            const cursor = structuredClone(this.cursorB);
            this.updateCursor(wayPointB, cursor);
            shapes.push(cursor);
        }

        const update: Partial<Plotly.Layout> = { shapes };
        return PlotlyLoader.load()
            .then(plotly => this.chartExists ? plotly.relayout(this.elementName, update) : undefined)
            .then(() => undefined);
    }

    public plotCharts(getTraces: (b: DiveTracesBuilder) => Partial<Plotly.ScatterData>[]): Promise<void> {
        this.updateLayoutThickFormat();
        this.updateLayoutAxisTitles();
        const traces: Plotly.Data[] = _(this.builders).map(b => getTraces(b))
            .flatten()
            .toArray().value();
        return PlotlyLoader.load()
            .then(plotly => this.chartExists ? plotly.react(this.elementName, traces, this.layout, this.options) : undefined)
            .then(() => undefined);
    }

    private updateLayoutThickFormat(): void {
        // setting to string instead expected d3 formatting function causes warning in console = want fix
        const maxDuration = this.totalDuration();
        this.layout.xaxis.tickformat = DateFormats.selectChartTimeFormat(maxDuration);
    }

    /** Axis titles are translated text, re-resolved on every redraw so a language switch is reflected immediately. */
    private updateLayoutAxisTitles(): void {
        const freshLayout = this.chartPlotterFactory.createLayout();
        this.layout.xaxis.title = freshLayout.xaxis.title;
        this.layout.yaxis.title = freshLayout.yaxis.title;
    }

    private updateCursor(wayPoint: WayPoint, cursor: Partial<Plotly.Shape>): void {
        cursor.x0 = DateFormats.toDate(wayPoint.startTime);
        cursor.x1 = DateFormats.toDate(wayPoint.endTime);
        cursor.y0 = wayPoint.startDepth;
        cursor.y1 = wayPoint.endDepth;
    }
}
