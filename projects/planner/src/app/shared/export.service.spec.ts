import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import pkg from '../../../../../package.json';
import { provideTestTranslate } from '../../testing/translate-testing.helpers';
import { ExportService } from './export.service';
import { DiveSchedules } from './dive.schedules';
import { UnitConversion } from './UnitConversion';
import { ReloadDispatcher } from './reloadDispatcher';
import { ViewSwitchService } from './viewSwitchService';
import { PlanUrlSerialization } from './PlanUrlSerialization';
import { SettingsNormalizationService } from './settings-normalization.service';
import { ApplicationSettingsService } from './ApplicationSettings';
import { Preferences } from './preferences';
import { ViewStates } from './viewStates';
import { LanguageService } from './language.service';
import { StandardGradientsService } from './standard-gradients.service';
import { PlannerService } from './planner.service';
import { WorkersFactoryCommon } from './serial.workers.factory';
import { StopsFilter } from './stopsFilter.service';
import { ClipboardService } from './clipboard.service';
import { ResamplingService } from './ResamplingService';

const chartDataUrl = 'data:image/png;base64,test-image';

const plotlyMock = vi.hoisted(() => ({
    react: vi.fn(),
    toImage: vi.fn(),
    purge: vi.fn()
}));

vi.mock('plotly.js-dist', () => plotlyMock);

const pdfMakeMock = vi.hoisted(() => ({
    addVirtualFileSystem: vi.fn(),
    createPdf: vi.fn(),
}));

vi.mock('pdfmake/build/pdfmake', () => ({
    __esModule: true,
    default: pdfMakeMock,
}));

// Extracts visible text from pdfmake text, table, and bullet-list nodes.
function collectPdfText(node: unknown): string[] {
    if (Array.isArray(node)) {
        return node.flatMap(collectPdfText);
    }

    if (typeof node === 'string') {
        return [node];
    }

    if (typeof node !== 'object' || node === null) {
        return [];
    }

    const value = node as Record<string, unknown>;

    if ('text' in value) {
        return collectPdfText(value.text);
    }

    if ('table' in value) {
        const table = value.table;
        if (typeof table === 'object' && table !== null && 'body' in table) {
            return collectPdfText(table.body);
        }
    }

    if ('ul' in value) {
        return collectPdfText(value.ul);
    }

    return [];
}

class MockClipboard implements Pick<ClipboardService, 'copy'> {
    contents = '';

    public copy(text: string): void {
        this.contents = text;
    }
}

describe('ExportService', () => {
    let pdfDownload: ReturnType<typeof vi.fn>;
    let sut: ExportService;
    let mockClipboard: MockClipboard;
    let viewSwitch: ViewSwitchService;
    let serialization: PlanUrlSerialization;
    let planner: PlannerService;

    function loadSimpleDive(): void {
        const urlDive = '?t=1-15-0-200-0.209-0&de=0-30-102-1,30-30-618-1&di=20,30&o=0,9,3,3,3,18,2,0.85,0.4,3,1.6,30,1.4,10,1,1,0,2,1,0,20,5&ao=1,0';
        serialization.fromUrl(urlDive);
        planner.calculate(1); // 1 because it's the default dive
    }

    function loadComplexDive(): void {
        const urlDive = '?t=1-15-0-200-0.2-0.03,2-11.1-0-200-0.24-0,3-11.2-0-200-0.21-0.01&de=0-55-300-1,55-45-1800-3,45-40-600-2&di=20,30&o=5,9,3,3,3,18,2,0.75,0.3,3,1.6,30,1.4,10,1,1,0,2,2,0,20,5&si=3600&ao=1,0';
        serialization.fromUrl(urlDive);
        planner.calculate(2);
    }

    beforeEach(() => {
        pdfMakeMock.addVirtualFileSystem.mockClear();
        pdfMakeMock.createPdf.mockReset();
        pdfDownload = vi.fn();
        pdfMakeMock.createPdf.mockReturnValue({ download: pdfDownload });

        plotlyMock.react.mockReset().mockResolvedValue(undefined);
        plotlyMock.toImage.mockReset().mockResolvedValue(chartDataUrl);
        plotlyMock.purge.mockReset();


        TestBed.configureTestingModule({
            providers: [
                ExportService,
                DiveSchedules,
                UnitConversion,
                ReloadDispatcher,
                ViewSwitchService,
                PlanUrlSerialization,
                SettingsNormalizationService,
                ApplicationSettingsService,
                Preferences,
                ViewStates,
                LanguageService,
                StopsFilter,
                StandardGradientsService,
                ResamplingService,
                PlannerService,
                WorkersFactoryCommon,
                provideTestTranslate(),
                { provide: ClipboardService, useClass: MockClipboard }
            ]
        });

        sut = TestBed.inject(ExportService);
        mockClipboard = TestBed.inject(ClipboardService) as unknown as MockClipboard;
        viewSwitch = TestBed.inject(ViewSwitchService);
        serialization = TestBed.inject(PlanUrlSerialization);
        planner = TestBed.inject(PlannerService);

        loadComplexDive();
    });

    describe('Text Export', () => {
        it('includes title', () => {
            sut.exportText();

            expect(mockClipboard.contents).toContain('2. CIRCUIT.OC 55 M, 45 MIN');
        });

        it('includes dive options', () => {
            sut.exportText();

            const expected = [
                'salinity.label salinity.brackish',
                'altitude.label: 5 m.a.s.l',
                'gradients.title gradients.high',
                'surfaceInterval.label: 01:00 min',
            ].join('\n');
            expect(mockClipboard.contents).toContain(expected);
        });

        it('includes tanks', () => {
            sut.exportText();

            const expected = [
                'EXPORT.TANKS',
                '─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────',
                'waypointsTable.gas  tanksComplex.size [l]  tanksComplex.pressure [bar]  diveInfo.consumedTab [bar]  export.rockBottom [bar]',
                '─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────',
                'Trimix 20/3                            15                          200  29                          30',
                'EAN24                                  11                          200  200                         200',
                'Helitrox 21/1                          11                          200  200                         200',
                '─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────',
            ].join('\n');
            expect(mockClipboard.contents).toContain(expected);
        });

        it('includes waypoint plan', () => {
            sut.exportText();

            const expected = [
                'EXPORT.PLAN',
                '───────────────────────────────────────────────────────────────────────────────────────────────────────',
                'waypointsTable.gas  waypointsTable.depth [m]  waypointsTable.duration [min]  waypointsTable.run [min]',
                '───────────────────────────────────────────────────────────────────────────────────────────────────────',
                'Trimix 20/3                               55                          05:00                     05:00',
                'Helitrox 21/1                             45                          30:00                     35:00',
                'EAN24                                     40                          10:00                     45:00',
                'EAN24                                     24                          01:46                     46:46',
                'EAN24                                     24                          00:51                     47:37',
                'EAN24                                     21                          00:20                     47:57',
                'EAN24                                     21                          03:31                     51:28',
                'EAN24                                     18                          00:20                     51:48',
                'EAN24                                     18                          05:43                     57:31',
                'EAN24                                     15                          00:20                     57:51',
                'EAN24                                     15                          07:32                   1:05:23',
                'EAN24                                     12                          00:20                   1:05:43',
                'EAN24                                     12                          11:03                   1:16:46',
                'EAN24                                      9                          01:00                   1:17:46',
                'EAN24                                      9                          17:34                   1:35:20',
                'EAN24                                      6                          01:00                   1:36:20',
                'EAN24                                      6                          30:28                   2:06:48',
                'EAN24                                      3                          01:00                   2:07:48',
                'EAN24                                      3                        1:03:47                   3:11:35',
                'EAN24                                      0                          01:00                   3:12:35',
                '───────────────────────────────────────────────────────────────────────────────────────────────────────',
            ].join('\n');
            expect(mockClipboard.contents).toContain(expected);
        });

        it('includes summary', () => {
            sut.exportText();

            const expected = [
                'EXPORT.SUMMARY',
                'diveInfo.totalDiveTime: 3:12:35 min',
                'diveInfo.timeToSurface: 195 min',
                'diveInfo.noDecoTime: 6 min',
                'diveInfo.cnsToxicity: 27%',
                'diveInfo.otuToxicity: 70',
            ].join('\n');
            expect(mockClipboard.contents).toContain(expected);
        });

        it('includes issues', () => {
            sut.exportText();

            const expected = [
                'EXPORT.ISSUES',
                '- diveIssues.notEnoughGasShort',
                '- 2:43 min, 30 m: diveIssues.mndExceeded',
                '- 3:12 min, 35 m: diveIssues.highDensity',
                '- 5:00 min, 55 m: diveIssues.highN2Switch diveIssues.highN2SwitchOverLimit',
                '- 5:00 min, 55 m: diveIssues.highDensity',
                '- 35:00 min, 45 m: diveIssues.highDensity',
                '- 6:16 min, 55 m: diveIssues.noDecoPrefix 6 diveIssues.noDecoSuffix',
            ].join('\n');
            expect(mockClipboard.contents).toContain(expected);
        });

        it('includes footer', () => {
            sut.exportText();

            const expected = [
                'about.disclaimerText',
                `GasPlanner ${pkg.version}`,
            ].join('\n');
            expect(mockClipboard.contents).toContain(expected);
        });

        it('shows consumed gas in liters when user prefers liters', () => {
            viewSwitch.switchConsumption();

            sut.exportText();

            const expected = [
                'EXPORT.TANKS',
                '─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────',
                'waypointsTable.gas  tanksComplex.size [l]  tanksComplex.pressure [bar]  diveInfo.consumedTab [l]  export.rockBottom [l]',
                '─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────',
                'Trimix 20/3                            15                          200  376                       391',
                'EAN24                                  11                          200  6,202                     9,643',
                'Helitrox 21/1                          11                          200  3,608                     5,413',
                '─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────',
            ].join('\n');
            expect(mockClipboard.contents).toContain(expected);
        });

        it('omits issues when there are no issues', () => {
            loadSimpleDive();

            sut.exportText();

            expect(mockClipboard.contents).not.toContain('EXPORT.ISSUES');
        });
    });

    describe('PDF Export', () => {
        function pdfTextLines(): string[] {
            const definition = pdfMakeMock.createPdf.mock.calls.at(-1)?.[0];

            return collectPdfText(definition?.content ?? [])
                .flatMap(text => text.split('\n'))
                .map(line => line.trim())
                .filter(Boolean);
        }

        it('includes title', async () => {
            await sut.exportPdf();

            expect(pdfTextLines()).toEqual(
                expect.arrayContaining(['2. CIRCUIT.OC 55 M, 45 MIN']),
            );
        });

        it('includes dive options', async () => {
            await sut.exportPdf();

            expect(pdfTextLines()).toEqual(expect.arrayContaining([
                'salinity.label salinity.brackish',
                'altitude.label: 5 m.a.s.l',
                'gradients.title gradients.high',
                'surfaceInterval.label: 01:00 min',
            ]));
        });

        it('includes chart', async () => {
            await sut.exportPdf();

            const definition = pdfMakeMock.createPdf.mock.calls.at(-1)?.[0] as
                | { content: unknown[] }
                | undefined;

            const imageNode = definition?.content.find(
                (node): node is Record<string, unknown> =>
                    typeof node === 'object' &&
                    node !== null &&
                    'image' in node
            );

            expect(plotlyMock.toImage).toHaveBeenCalledWith(
                expect.any(HTMLElement),
                { format: 'png', width: 912, height: 480 }
            );
            expect(imageNode).toEqual(expect.objectContaining({
                image: chartDataUrl,
                width: 500,
                alignment: 'center'
            }));
        });


        it('includes tanks', async () => {
            await sut.exportPdf();

            expect(pdfTextLines()).toEqual(expect.arrayContaining([
                'EXPORT.TANKS',
                'waypointsTable.gas',
                'tanksComplex.size [l]',
                'tanksComplex.pressure [bar]',
                'diveInfo.consumedTab [bar]',
                'export.rockBottom [bar]',
                'Trimix 20/3',
                'EAN24',
                'Helitrox 21/1',
                '29',
                '30',
                '200',
            ]));
        });

        it('includes waypoint plan', async () => {
            await sut.exportPdf();

            expect(pdfTextLines()).toEqual(expect.arrayContaining([
                'EXPORT.PLAN',
                'waypointsTable.gas',
                'waypointsTable.depth [m]',
                'waypointsTable.duration [min]',
                'waypointsTable.run [min]',
                'Trimix 20/3',
                'Helitrox 21/1',
                'EAN24',
                '55',
                '45',
                '05:00',
                '30:00',
                '3:12:35',
            ]));
        });

        it('includes summary', async () => {
            await sut.exportPdf();

            expect(pdfTextLines()).toEqual(expect.arrayContaining([
                'EXPORT.SUMMARY',
                'diveInfo.totalDiveTime: 3:12:35 min',
                'diveInfo.timeToSurface: 195 min',
                'diveInfo.noDecoTime: 6 min',
                'diveInfo.cnsToxicity: 27%',
                'diveInfo.otuToxicity: 70',
            ]));
        });

        it('includes issues', async () => {
            await sut.exportPdf();

            expect(pdfTextLines()).toEqual(expect.arrayContaining([
                'EXPORT.ISSUES',
                'diveIssues.notEnoughGasShort',
                '2:43 min, 30 m: diveIssues.mndExceeded',
                '3:12 min, 35 m: diveIssues.highDensity',
                '5:00 min, 55 m: diveIssues.highN2Switch diveIssues.highN2SwitchOverLimit',
                '5:00 min, 55 m: diveIssues.highDensity',
                '35:00 min, 45 m: diveIssues.highDensity',
                '6:16 min, 55 m: diveIssues.noDecoPrefix 6 diveIssues.noDecoSuffix',
            ]));
        });

        it('includes footer', async () => {
            await sut.exportPdf();

            expect(pdfTextLines()).toEqual(expect.arrayContaining([
                'about.disclaimerText',
                `GasPlanner ${pkg.version}`,
            ]));
        });

        it('shows consumed gas in liters when user prefers liters', async () => {
            viewSwitch.switchConsumption();
            await sut.exportPdf();

            expect(pdfTextLines()).toEqual(expect.arrayContaining([
                'EXPORT.TANKS',
                'diveInfo.consumedTab [l]',
                'export.rockBottom [l]',
                '376',
                '391',
                '6,202',
                '9,643',
                '3,608',
                '5,413',
            ]));
        });

        it('omits issues when there are no issues', async () => {
            loadSimpleDive();

            await sut.exportPdf();

            expect(pdfTextLines()).not.toContain('EXPORT.ISSUES');
        });

        it('downloads the created PDF', async () => {
            await sut.exportPdf();

            expect([
                pdfMakeMock.createPdf.mock.calls.length,
                pdfDownload.mock.calls.length,
            ]).toEqual([1, 1]);
        });

        it('downloads the PDF with the dive title as the filename', async () => {
            await sut.exportPdf();

            expect(pdfDownload).toHaveBeenCalledWith('2. circuit.oc 55 m, 45 min.pdf');
        });

        it('cleans up the chart element after rendering', async () => {
            await sut.exportPdf();

            const chartElement = plotlyMock.toImage.mock.calls[0][0] as HTMLElement;
            expect(plotlyMock.purge).toHaveBeenCalledWith(chartElement);
            expect(document.body.contains(chartElement)).toBe(false);
        });

        it('cleans up the chart element if chart export fails', async () => {
            plotlyMock.toImage.mockRejectedValueOnce(new Error('chart export failed'));

            await expect(sut.exportPdf()).rejects.toThrow('chart export failed');

            const chartElement = plotlyMock.toImage.mock.calls[0][0] as HTMLElement;
            expect(plotlyMock.purge).toHaveBeenCalledWith(chartElement);
            expect(document.body.contains(chartElement)).toBe(false);
        });
    });
});
