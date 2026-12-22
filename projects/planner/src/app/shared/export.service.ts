import { inject, Service } from '@angular/core';
import { InterpolationParameters, TranslateService } from '@ngx-translate/core';
import { PlotlyLoader } from './plotly.loader';
import _ from 'lodash';
import type {
    Content,
    StyleDictionary,
    TDocumentDefinitions,
    TableCell,
} from 'pdfmake/interfaces';
import pkg from '../../../../../package.json';
import { Salinity, OtuCalculator, GasMixtures } from 'scuba-physics';
import { DiveSchedule, DiveSchedules } from './dive.schedules';
import { StandardGradients } from './standard-gradients';
import { UnitConversion } from './UnitConversion';
import { DateFormats } from './formaters';
import { LanguageService } from './language.service';
import { DiveResults } from './diveresults';
import { BoundEvent, EventSeverity } from './models';
import { TextConstants } from './TextConstants';
import { StopsFilter } from './stopsFilter.service';
import { ViewSwitchService } from './viewSwitchService';
import { ClipboardService } from './clipboard.service';
import { ChartPlotter, ChartPlotterFactory } from './chartPlotter';
import { ResamplingService } from './ResamplingService';

@Service()
export class ExportService {
    private clipboard = inject(ClipboardService);
    private schedules = inject(DiveSchedules);
    private resampling = inject(ResamplingService);
    private translateService = inject(TranslateService);
    private language = inject(LanguageService);
    private viewSwitch = inject(ViewSwitchService);
    private units = inject(UnitConversion);
    private stops = inject(StopsFilter);

    private readonly pdfStyles = {
        title: {
            fontSize: 18,
            bold: true,
            color: '#263746',
            margin: [0, 0, 0, 10]
        },
        metadata: {
            fontSize: 9,
            color: '#4B5563',
            margin: [0, 0, 0, 3]
        },
        sectionHeading: {
            fontSize: 12,
            bold: true,
            color: '#263746',
            margin: [0, 14, 0, 6]
        },
        body: {
            fontSize: 9,
            margin: [0, 0, 0, 8]
        },
        disclaimer: {
            fontSize: 8,
            color: '#555555',
            alignment: 'center',
            margin: [0, 16, 0, 0]
        }
    } as StyleDictionary;

    private get dive(): DiveSchedule {
        return this.schedules.selected;
    }

    private get salinity(): string {
        switch (this.schedules.selectedOptions.salinity) {
            case Salinity.salt:
                return this.translate('salinity.salt');
            case Salinity.brackish:
                return this.translate('salinity.brackish');
            default:
                return this.translate('salinity.fresh');
        }
    }

    private get surfaceInterval(): string {
        return this.dive.surfaceInterval === Infinity
            ? this.translate('surfaceInterval.firstDive')
            : DateFormats.formatShortTime(this.dive.surfaceInterval) + ' min';
    }

    private get cns(): string {
        if (this.dive.diveResult.cns >= 1000) {
            return this.translate(TextConstants.cnsOverOneThousand);
        }

        return this.language.formatNumber(this.dive.diveResult.cns, '1.0-0') + '%';
    }

    private get tanksMetric(): [string[], string[][]] {
        return [[
            this.translate('waypointsTable.gas'),
            `${this.translate('tanksComplex.size')} [${this.units.volume}]`,
            `${this.translate('tanksComplex.pressure')} [${this.units.pressure}]`,
            `${this.translate('diveInfo.consumedTab')} [${this.units.pressure}]`,
            `${this.translate('export.rockBottom')} [${this.units.pressure}]`
        ],
        this.schedules.selectedTanks.tanks.map(tank => [
            tank.name,
            this.language.formatNumber(tank.size, '1.0-0'),
            this.language.formatNumber(tank.startPressure, '1.0-0'),
            this.language.formatNumber(tank.consumed, '1.0-0'),
            this.language.formatNumber(tank.reserve, '1.0-0')
        ]
        )];
    }

    private get tanksImperial(): [string[], string[][]] {
        return [[
            this.translate('waypointsTable.gas'),
            `${this.translate('tanksComplex.size')} [${this.units.volume}]`,
            `${this.translate('tanksComplex.pressure')} [${this.units.pressure}]`,
            `${this.translate('diveInfo.consumedTab')} [${this.units.volume}]`,
            `${this.translate('export.rockBottom')} [${this.units.volume}]`
        ],
        this.schedules.selectedTanks.tanks.map((tank, i) => [
            tank.name,
            this.language.formatNumber(tank.size, '1.0-0'),
            this.language.formatNumber(tank.startPressure, '1.0-0'),
            this.language.formatNumber(this.dive.diveResult.consumedGases[i].consumed, '1.0-0'),
            this.language.formatNumber(this.dive.diveResult.consumedGases[i].reserve, '1.0-0')
        ]
        )];
    }

    private get title(): string {
        return this.dive.title;
    }

    private get options(): string[] {
        const options = this.schedules.selectedOptions;
        const gradient = StandardGradients.labelFor(options.gfLow, options.gfHigh);

        return [
            `${this.translate('salinity.label')} ${this.salinity}`,
            `${this.translate('altitude.label')}: ${options.altitude} ${this.units.altitude}`,
            `${this.translate('gradients.title')} ${this.translate(gradient)}`,
            `${this.translate('surfaceInterval.label')}: ${this.surfaceInterval}`
        ];
    }

    private get tanks(): [string[], string[][], Alignment[]] {
        const [titles, contents] = this.viewSwitch.consumptionInLiters
            ? this.tanksImperial
            : this.tanksMetric;
        const alignments = [
            Alignment.left,
            Alignment.right,
            Alignment.right,
            Alignment.left,
            Alignment.left
        ];

        return [titles, contents, alignments];
    }

    private get plan(): [string[], string[][], Alignment[]] {
        const titles = [
            this.translate('waypointsTable.gas'),
            `${this.translate('waypointsTable.depth')} [${this.units.length}]`,
            `${this.translate('waypointsTable.duration')} [min]`,
            `${this.translate('waypointsTable.run')} [min]`
        ] as string[];
        const contents = this.stops.wayPoints.map(waypoint => [
            waypoint.gasName,
            this.language.formatNumber(waypoint.endDepth, '1.0-0'),
            DateFormats.formatDuration(waypoint.duration, this.stops.totalDuration, this.language.localeId),
            DateFormats.formatDuration(waypoint.endTime, this.stops.totalDuration, this.language.localeId)
        ]);
        const alignments = [
            Alignment.left,
            Alignment.right,
            Alignment.right,
            Alignment.right
        ];

        return [titles, contents, alignments];
    }

    private get summary(): string[] {
        const result = this.dive.diveResult;
        const totalDuration = DateFormats.formatDuration(
            result.totalDuration,
            result.totalDuration,
            this.language.localeId
        );

        return [
            `${this.translate('diveInfo.totalDiveTime')}: ${totalDuration} min`,
            `${this.translate('diveInfo.timeToSurface')}: ${this.language.formatNumber(result.timeToSurface, '1.0-0')} min`,
            `${this.translate('diveInfo.noDecoTime')}: ${this.language.formatNumber(result.noDecoTime, '1.0-0')} min`,
            `${this.translate('diveInfo.cnsToxicity')}: ${this.cns}`,
            `${this.translate('diveInfo.otuToxicity')}: ${this.language.formatNumber(result.otu, '1.0-0')}`
        ];
    }

    private get issues(): string[] {
        return new ExportIssuesBuilder(
            this.dive.diveResult,
            {
                lengthUnit: this.units.length,
                maxPpO2: this.schedules.selectedOptions.maxPpO2,
                maxDecoPpO2: this.schedules.selectedOptions.maxDecoPpO2,
                minimumDuration: this.schedules.selectedDepths.planDuration + 1,
                noDeco: this.dive.diveResult.noDecoTime
            },
            this.translateService,
            this.language
        ).build();
    }

    private get footer(): string[] {
        return [
            this.translate('about.disclaimerText'),
            `GasPlanner ${pkg.version}`
        ];
    }

    private get titleText(): string {
        return `${this.toUppercase(this.title)}\n`;
    }

    private get optionsText(): string {
        return `${this.options.join('\n')}\n`;
    }

    private get tanksText(): string {
        const table = new TextExportTableBuilder(...this.tanks).build();
        return `${this.toUppercase(this.translate('export.tanks'))}\n${table}`;
    }

    private get planText(): string {
        const table = new TextExportTableBuilder(...this.plan).build();
        return `${this.toUppercase(this.translate('export.plan'))}\n${table}`;
    }

    private get summaryText(): string {
        return this.textSection('export.summary', this.summary.join('\n'));
    }

    private get issuesText(): string {
        const issues = this.issues;
        const body = issues.map(issue => `- ${issue}`).join('\n');

        return this.textSection('export.issues', body);
    }

    private get footerText(): string {
        return `${this.footer.join('\n')}\n`;
    }

    private get titlePdf(): Content {
        return {
            text: this.toUppercase(this.title),
            style: 'title'
        };
    }

    private get optionsPdf(): Content {
        return {
            text: this.options.join('\n'),
            style: 'metadata',
            margin: [0, 0, 0, 8]
        };
    }

    private get tanksPdf(): Content[] {
        return [
            this.sectionHeadingPdf(this.translate('export.tanks')),
            new PdfExportTableBuilder(...this.tanks).build()
        ];
    }

    private get planPdf(): Content[] {
        return [
            this.sectionHeadingPdf(this.translate('export.plan')),
            new PdfExportTableBuilder(...this.plan).build()
        ];
    }

    private get summaryPdf(): Content[] {
        return this.pdfTextSection(
            this.translate('export.summary'),
            this.summary.join('\n')
        );
    }

    private get issuesPdf(): Content[] {
        const issues = this.issues;

        if (issues.length === 0) {
            return [];
        }

        return [
            this.sectionHeadingPdf(this.translate('export.issues')),
            {
                ul: [...issues],
                style: 'body'
            }
        ];
    }

    private get footerPdf(): Content {
        return {
            text: this.footer.join('\n'),
            style: 'disclaimer'
        };
    }

    public exportText(): void {
        const text = [
            this.titleText,
            this.optionsText,
            this.tanksText,
            this.planText,
            this.summaryText,
            this.issuesText,
            this.footerText
        ]
            .filter(Boolean)  // Exclude issues if there are none
            .join('\n');

        this.clipboard.copy(
            text,
            this.translate('export.textExportSuccess')
        );
    }

    public async exportPdf(): Promise<void> {
        // Loaded on demand, the library with embedded fonts is too big for the initial bundle.
        const [{ default: pdfMake }, { default: pdfFonts }] = await Promise.all([
            import('pdfmake/build/pdfmake'),
            import('pdfmake/build/vfs_fonts')
        ]);
        pdfMake.addVirtualFileSystem(pdfFonts);

        const docDefinition: TDocumentDefinitions = {
            pageSize: 'A4',
            pageMargins: [36, 40, 36, 40],
            defaultStyle: { fontSize: 9 },
            styles: this.pdfStyles,
            content: [
                this.titlePdf,
                this.optionsPdf,
                await this.chartImage(),
                ...this.tanksPdf,
                ...this.planPdf,
                ...this.summaryPdf,
                ...this.issuesPdf,
                this.footerPdf
            ]
        };

        await pdfMake.createPdf(docDefinition).download(`${this.dive.title}.pdf`);
    }

    private translate(key: string): string {
        return this.translateService.instant(key) as string;
    }

    private toUppercase(str: string): string {
        return str.toLocaleUpperCase(this.language.localeId);
    }

    private textSection(titleKey: string, body: string): string {
        if (!body.trim()) {
            return '';
        }

        const title = this.toUppercase(this.translate(titleKey));
        return `${title}\n${body}\n`;
    }

    private sectionHeadingPdf(text: string): Content {
        return {
            text: this.toUppercase(text),
            style: 'sectionHeading'
        };
    }

    private pdfTextSection(title: string, body: string): Content[] {
        if (!body.trim()) {
            return [];
        }

        return [
            this.sectionHeadingPdf(title),
            { text: body, style: 'body' }
        ];
    }

    private async chartImage(): Promise<Content> {
        return new PdfExportChartBuilder(
            this.resampling,
            this.units,
            this.translateService,
            this.dive
        ).build();
    }
}

interface DiveIssue {
    severity: EventSeverity;
    text: string;
    timeStamp?: number;
    depth?: number;
    lengthUnit?: string;
}

interface IssuesContext {
    lengthUnit: string;
    maxPpO2: number;
    maxDecoPpO2: number;
    minimumDuration: number;
    noDeco: number;
}

interface EventIssueRule {
    matches: (event: BoundEvent) => boolean;
    getText: (event: BoundEvent) => string;
    includeTimeStamp?: boolean;
}

/**
 * Extension of ExportService that handles the logic of constructing the list of issues
 * (Most logic copied from DiveIssuesComponent)
*/
class ExportIssuesBuilder {
    private readonly eventIssueRules: readonly EventIssueRule[] = [
        {
            matches: event => event.isBrokenCeiling,
            getText: () => this.translate('diveIssues.brokenCeiling')
        },
        {
            matches: event => event.isLowPpO2,
            getText: () => this.translate('diveIssues.lowPpo2')
        },
        {
            matches: event => event.isHighPpO2,
            getText: () => this.translate('diveIssues.highPpO2')
        },
        {
            matches: event => event.isPpO2OutOfRange,
            getText: event => this.translate('diveIssues.loopPpO2OutOfRange', {
                ppO2: this.num(event.ppO2, '1.2-2'),
                min: this.num(GasMixtures.minPpO2, '1.2-2'),
                max: this.num(this.context.maxPpO2, '1.1-2'),
                maxDeco: this.num(this.context.maxDecoPpO2, '1.1-2')
            })
        },
        {
            matches: event => event.isHighDescentSpeed,
            getText: () => this.translate('diveIssues.highDescentSpeed')
        },
        {
            matches: event => event.isHighAscentSpeed,
            getText: () => this.translate('diveIssues.highAscentSpeed')
        },
        {
            matches: event => event.isHighN2Switch,
            getText: event =>
                `${this.translate('diveIssues.highN2Switch')} ` +
                this.translate('diveIssues.highN2SwitchOverLimit', {
                    points: this.num(event.n2OverLimit, '1.0-1')
                })
        },
        {
            matches: event => event.isMndExceeded,
            getText: () => this.translate('diveIssues.mndExceeded')
        },
        {
            matches: event => event.isHighDensity,
            getText: () => this.translate('diveIssues.highDensity')
        },
        {
            matches: event => event.isMinDepth,
            getText: () => this.translate('diveIssues.minDepth'),
            includeTimeStamp: false
        },
        {
            matches: event => event.isMaxDepth,
            getText: () => this.translate('diveIssues.maxDepth'),
            includeTimeStamp: false
        },
        {
            matches: event => event.isMissingAirbreak,
            getText: () => this.translate('diveIssues.missingAirbreak')
        },
        {
            matches: event => event.isNoDeco,
            getText: () =>
                `${this.translate('diveIssues.noDecoPrefix')} ` +
                `${this.num(this.context.noDeco)} ` +
                this.translate('diveIssues.noDecoSuffix')
        }
    ];

    private issues: DiveIssue[] = [];

    constructor(
        private dive: DiveResults,
        private context: IssuesContext,
        private translateService: TranslateService,
        private languageService: LanguageService
    ) {}

    /** Highest severity first */
    private get orderedEvents(): BoundEvent[] {
        return [...this.dive.events].sort(
            (a, b) => b.severity - a.severity || a.timeStamp - b.timeStamp
        );
    }

    /** Builds list of dive issues ready for export formatting */
    public build(): string[] {
        this.issues = [];

        this.fillIssues();

        return this.issues.map(issue => this.issueToText(issue));
    }

    private fillIssues(): void {
        this.addCalculationIssues();

        if (this.dive.hasErrors) {
            return;
        }

        this.addGasIssues();
        this.addIssuesFromEvents();
        this.addToxicityIssues();
    }

    private addCalculationIssues(): void {
        if (this.dive.calculated && this.dive.failed) {
            this.add(EventSeverity.error, this.translate('diveIssues.calculationError'));
        }

        if (this.dive.diveInfoCalculated && this.dive.notEnoughTime) {
            this.add(
                EventSeverity.error,
                `${this.translate('diveIssues.notEnoughTimePrefix')} ` +
                `${this.num(this.context.minimumDuration)} ` +
                this.translate('diveIssues.notEnoughTimeSuffix')
            );
        }
    }

    private addGasIssues(): void {
        if (!this.dive.calculated || !this.dive.notEnoughGas) {
            return;
        }

        const text = this.dive.showMaxBottomTime
            ? `${this.translate('diveIssues.notEnoughGasPrefix')} ` +
                `${this.num(this.dive.maxTime)} ` +
                this.translate('diveIssues.notEnoughGasSuffix')
            : this.translate('diveIssues.notEnoughGasShort');

        this.add(EventSeverity.error, text);
    }

    private addIssuesFromEvents(): void {
        for (const event of this.orderedEvents) {
            this.addEventIssues(event);
        }
    }

    private addToxicityIssues(): void {
        if (this.dive.diveInfoCalculated && this.dive.otuExceeded) {
            this.add(
                EventSeverity.warning,
                `${this.translate('diveIssues.otuExceededPrefix')} ` +
                `(${this.num(this.dive.otu)}/${this.num(OtuCalculator.dailyLimit)} OTU)! ` +
                this.translate('diveIssues.otuExceededSuffix')
            );
        }

        if (this.dive.diveInfoCalculated && this.dive.cnsExceeded) {
            this.add(
                EventSeverity.warning,
                `${this.translate('diveIssues.cnsExceededPrefix')} ` +
                `(${this.num(this.dive.cnsWarningLevel)} %)! ` +
                this.translate('diveIssues.cnsExceededSuffix')
            );
        }
    }

    private addEventIssues(event: BoundEvent): void {
        for (const rule of this.eventIssueRules) {
            if (rule.matches(event)) {
                this.addEvent(
                    rule.getText(event),
                    event,
                    rule.includeTimeStamp ?? true
                );
            }
        }
    }

    private add(severity: EventSeverity, text: string): void {
        this.issues.push({ severity, text });
    }

    private addEvent(
        text: string,
        event: BoundEvent,
        includeTimeStamp = true
    ): void {
        this.issues.push({
            severity: event.severity,
            text,
            timeStamp: includeTimeStamp ? event.timeStamp : undefined,
            depth: event.depth,
            lengthUnit: this.context.lengthUnit
        });
    }

    private translate(key: string, params?: InterpolationParameters): string {
        return this.translateService.instant(key, params) as string;
    }

    private num(value: number, digitsInfo = '1.0-0'): string {
        return this.languageService.formatNumber(value, digitsInfo);
    }

    private issueToText(issue: DiveIssue): string {
        const parts: string[] = [];

        if (issue.timeStamp !== undefined) {
            parts.push(`${DateFormats.formatDuration(issue.timeStamp, issue.timeStamp, this.languageService.localeId)} min`);
        }

        if (issue.depth !== undefined) {
            parts.push(`${this.languageService.formatNumber(issue.depth, '1.0-0')} ${issue.lengthUnit}`);
        }

        const metadata = parts.length > 0 ? `${parts.join(', ')}: ` : '';
        return metadata + issue.text;
    }
}

enum Alignment {
    left = 'left',
    right = 'right'
}

const ROW_MARGIN = 2;

/** Extension of ExportService that handles the logic of constructing a formatted table */
class TextExportTableBuilder {
    // Left and right edges for each column
    private edges: [number, number][] = [];

    /** Make sure titles, alignments and all arrays inside rows have the same length */
    constructor(
        private readonly titles: string[],
        private readonly rows: string[][],
        private readonly alignments: Alignment[]
    ) {}

    private get allRows(): string[][] {
        return [this.titles, ...this.rows];
    }

    private get separator(): string {
        return '─'.repeat((this.edges.at(-1) ?? [0, 0])[1] + ROW_MARGIN);
    }

    private get titlesRow(): string {
        return this.formatRow(this.titles);
    }

    private get formattedRows(): string {
        return this.rows.map(row =>
            this.formatRow(row)
        ).join('\n');
    }

    public build(): string {
        this.calculateEdges();

        return [
            this.separator,
            this.titlesRow,
            this.separator,
            this.formattedRows,
            this.separator
        ].join('\n') + '\n';
    }

    private calculateEdges(): void {
        this.resetEdges();

        let lastRightEdge = -ROW_MARGIN;
        let leftEdge: number;
        let rightEdge: number;

        for (const [i, column] of _.unzip(this.allRows).entries()) {
            leftEdge = lastRightEdge + ROW_MARGIN;
            rightEdge = leftEdge;

            // Set rightEdge to leftEdge + longestItem.length
            for (const item of column) {
                rightEdge = Math.max(rightEdge, leftEdge + item.length);
            }

            this.edges[i][0] = leftEdge;
            this.edges[i][1] = rightEdge;
            lastRightEdge = rightEdge;
        }
    }

    private resetEdges(): void {
        this.edges = Array.from({ length: this.titles.length }, () => [0, 0]);
    }

    private formatRow(row: string[]): string {
        return row.map((item, i) =>
            this.formatItem(item, this.edges[i][1] - this.edges[i][0], this.alignments[i])
        ).join(' '.repeat(ROW_MARGIN)).trimEnd();
    }

    private formatItem(item: string, columnWidth: number, alignment: Alignment): string {
        const padding = ' '.repeat(columnWidth - item.length);

        return alignment === Alignment.left
            ? item + padding
            : padding + item;
    }
}

/** Extension of ExportService that handles the logic of constructing a pdfmake table */
class PdfExportTableBuilder {
    /** Make sure titles, alignments and all arrays inside rows have the same length */
    constructor(
        private readonly titles: string[],
        private readonly rows: string[][],
        private readonly alignments: Alignment[]
    ) {}

    private get titlesRow(): TableCell[] {
        return this.titles.map((text, i) => ({
            text,
            bold: true,
            color: '#FFFFFF',
            fillColor: '#263746',
            alignment: this.alignments[i],
            margin: [5, 6, 5, 6]
        }));
    }

    private get dataRows(): TableCell[][] {
        return this.rows.map((row, rowIndex) =>
            row.map((text, i) => ({
                text,
                alignment: this.alignments[i],
                fillColor: rowIndex % 2 === 0 ? '#F2F5F7' : '#FFFFFF',
                margin: [5, 4, 5, 4]
            }))
        );
    }

    public build(): Content {
        return {
            table: {
                headerRows: 1,
                widths: this.titles.map(() => '*'),
                body: [this.titlesRow, ...this.dataRows],
                dontBreakRows: true,
                keepWithHeaderRows: 1
            },
            layout: 'lightHorizontalLines'
        };
    }
}

/** Extension of ExportService that builds the dive chart and returns it as pdfmake Content */
class PdfExportChartBuilder {
    private element: HTMLDivElement = document.createElement('div');

    constructor(
        private resampling: ResamplingService,
        private units: UnitConversion,
        private translate: TranslateService,
        private dive: DiveSchedule
    ) {}

    public async build(): Promise<Content> {
        try {
            this.createElement();
            await this.plotChart();

            const chartUrl = await this.chartToImageUrl();
            return {
                image: chartUrl,
                width: 500,
                alignment: 'center',
                margin: [0, 8, 0, 8]
            };
        } finally {
            await this.cleanupChartElement();
        }
    }

    private createElement(): void {
        const element = document.createElement('div');
        element.id = `export-chart-${Date.now()}`;
        Object.assign(element.style, {
            position: 'fixed',
            left: '-10000px',
            top: '0',
            width: '1400px',
            height: '700px'
        });
        document.body.appendChild(element);

        this.element = element;
    }

    private async plotChart(): Promise<void> {
        const chartPlotterFactory = new ChartPlotterFactory(
            this.resampling,
            this.units,
            key => this.translate.instant(key) as string
        );
        const profileTraces = chartPlotterFactory.create(
            () => this.dive.diveResult
        );
        const plotter = new ChartPlotter(
            this.element.id,
            () => profileTraces.chartEnd,
            chartPlotterFactory,
            profileTraces
        );

        await plotter.plotAllCharts();
    }

    private async chartToImageUrl(): Promise<string> {
        const plotly = await PlotlyLoader.load();
        return plotly.toImage(this.element, {
            format: 'png',
            width: 912,
            height: 480
        });
    }

    private async cleanupChartElement(): Promise<void> {
        const plotly = await PlotlyLoader.load();
        plotly.purge(this.element);
        this.element.remove();
    }
}
