import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { DatePipe } from '@angular/common';
import * as Plotly from 'plotly.js-dist';
import { ProfileDifferenceChartComponent } from './diff-profilechart.component';
import { ChartPlotterFactory } from '../../shared/chartPlotter';
import { UnitConversion } from '../../shared/UnitConversion';
import { ResamplingService } from '../../shared/ResamplingService';
import { ProfileComparatorService } from '../../shared/diff/profileComparatorService';
import { SelectedWaypoint } from '../../shared/selectedwaypointService';
import { DiveSchedules } from '../../shared/dive.schedules';
import { ReloadDispatcher } from '../../shared/reloadDispatcher';
import { SelectedDiffWaypoint } from '../../shared/diff/selected-diff-waypoint.service';
import { provideTestTranslate } from '../../../testing/translate-testing.helpers';
import { navigateAway, unhandledRejections } from '../../../testing/navigation.testing';
import { ProfileTissues } from 'scuba-physics';
import { ValidatorGroups } from '../../shared/ValidatorGroups';
import { RestIntervalTissues } from '../../shared/restIntervalTissues';
import { WorkersFactoryCommon } from '../../shared/serial.workers.factory';

export class ProfileDifferenceChartPage {
    constructor(private fixture: ComponentFixture<ProfileDifferenceChartComponent>) { }

    public get heatMapButton(): HTMLButtonElement {
        return this.fixture.debugElement.query(By.css('[data-testid="heat-map-button"]')).nativeElement as HTMLButtonElement;
    }

    public get alignByEndButton(): HTMLInputElement {
        return this.fixture.debugElement.query(By.css('[data-testid="align-by-end-button"]')).nativeElement as HTMLInputElement;
    }

    public get intervalInput(): HTMLInputElement {
        return this.fixture.debugElement.query(By.css('[data-testid="interval-input"]')).nativeElement as HTMLInputElement;
    }
}

describe('ProfileDifferenceChartComponent', () => {
    let component: ProfileDifferenceChartComponent;
    let fixture: ComponentFixture<ProfileDifferenceChartComponent>;
    let page: ProfileDifferenceChartPage;

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [ProfileDifferenceChartComponent],
            providers: [
                UnitConversion,
                SelectedWaypoint,
                ProfileComparatorService,
                ResamplingService,
                DiveSchedules,
                ReloadDispatcher,
                SelectedDiffWaypoint,
                DatePipe,
                ValidatorGroups,
                WorkersFactoryCommon,
                provideTestTranslate()
            ]
        });
        fixture = TestBed.createComponent(ProfileDifferenceChartComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
        page = new ProfileDifferenceChartPage(fixture);
    });

    it('creates', () => {
        expect(component).toBeTruthy();
        expect(page.heatMapButton).toBeTruthy();
        expect(page.alignByEndButton).toBeTruthy();
    });

    // navigation destroys the chart, before lazy loaded Plotly draws it
    it('destroyed before chart is drawn doesn\'t fail', async () => {
        // otherwise its chart element would be found
        navigateAway(fixture);

        const rejections = await unhandledRejections(() => {
            const destroyed = TestBed.createComponent(ProfileDifferenceChartComponent);
            destroyed.detectChanges();
            navigateAway(destroyed);
        });

        expect(rejections).toEqual([]);
    });

    it('has functional heatMap button', () => {
        const valueBefore = component.showHeatMap;

        page.heatMapButton.click();

        const valueAfter = component.showHeatMap;
        expect(valueAfter).not.toEqual(valueBefore);
    });

    it('has functional alignByEnd button', () => {
        const diff = TestBed.inject(ProfileComparatorService);
        const valueBefore = diff.alignByEnd;

        page.alignByEndButton.click();

        const valueAfter = diff.alignByEnd;
        expect(valueAfter).not.toEqual(valueBefore);
    });

    it('plots heat maps when profiles are calculated after the view was rendered', async () => {
        const diff = TestBed.inject(ProfileComparatorService);
        const dispatcher = TestBed.inject(ReloadDispatcher);
        diff.profileAResults.updateProfile([], ProfileTissues.createAtSurface(0), []);
        diff.profileBResults.updateProfile([], ProfileTissues.createAtSurface(0), []);

        dispatcher.sendWayPointsCalculated();
        // lets Plotly promises settle, so an unhandled rejection fails this spec
        await new Promise((resolve) => setTimeout(resolve));

        const heatMap = fixture.debugElement.query(By.css('#heatmapPlotA')).nativeElement as HTMLElement;
        expect(heatMap.classList).toContain('plot-display');
        expect(heatMap.querySelector('svg.main-svg')).not.toBeNull();
    });

    it('plots heat maps when heat map is switched on', async () => {
        const diff = TestBed.inject(ProfileComparatorService);
        diff.profileAResults.updateProfile([], ProfileTissues.createAtSurface(0), []);
        diff.profileBResults.updateProfile([], ProfileTissues.createAtSurface(0), []);

        page.heatMapButton.click();
        page.heatMapButton.click();
        await new Promise((resolve) => setTimeout(resolve));

        const heatMap = fixture.debugElement.query(By.css('#heatmapPlotB')).nativeElement as HTMLElement;
        expect(component.showHeatMap).toBe(true);
        expect(heatMap.querySelector('svg.main-svg')).not.toBeNull();
    });

    it('passes rest interval to heat map', async () => {
        const diff = TestBed.inject(ProfileComparatorService);
        diff.profileAResults.updateProfile([], ProfileTissues.createAtSurface(0), []);
        diff.profileBResults.updateProfile([], ProfileTissues.createAtSurface(0), []);
        const calculate = vi.spyOn(RestIntervalTissues.prototype, 'calculate');

        fixture.componentRef.setInput('restInterval', 1800);
        await fixture.whenStable();
        // lets Plotly promises settle, so an unhandled rejection fails this spec
        await new Promise((resolve) => setTimeout(resolve));

        expect(calculate).toHaveBeenLastCalledWith(expect.anything(), expect.any(Number), 1800);
    });

    it('typing rest interval updates the model', async () => {
        page.intervalInput.value = '00:30';
        page.intervalInput.dispatchEvent(new Event('input'));
        fixture.detectChanges();
        await fixture.whenStable();

        expect(component.restInterval()).toBe(1800);
    });

    describe('Chart legend', () => {
        const point = (uid: string, y: number, text = ''): Plotly.PlotDatum =>
            ({ x: '1970-02-01 00:29:00', y, text, data: { uid } }) as unknown as Plotly.PlotDatum;

        const hover = async (): Promise<void> => {
            component.plotlyHover({
                points: [
                    point('diffResultsTable.profileB.depth', 6),
                    point('diffResultsTable.profileA.depth', 3),
                    point('diffResultsTable.profileA.events', 3, 'Safety stop')
                ]
            } as unknown as Plotly.PlotMouseEvent);
            await fixture.whenStable();
        };

        const row = (testId: string): HTMLElement =>
            fixture.debugElement.query(By.css(`[data-testid="${testId}"]`)).nativeElement as HTMLElement;
        const rowText = (testId: string): string => row(testId).textContent?.trim() ?? '';

        it('reserves empty rows when nothing is hovered', () => {
            expect(rowText('chart-legend-time')).toBe('');
            expect(rowText('chart-legend-a')).toBe('');
            expect(rowText('chart-legend-b')).toBe('');
        });

        it('shows hovered time once and values of each profile in own row', async () => {
            await hover();

            expect(rowText('chart-legend-time')).toBe('29:00');
            expect(rowText('chart-legend-a')).toContain('diffResultsTable.profileA');
            expect(rowText('chart-legend-a')).toContain('3 m');
            expect(rowText('chart-legend-a')).toContain('Safety stop');
            expect(rowText('chart-legend-a')).not.toContain('6 m');
            expect(rowText('chart-legend-b')).toContain('diffResultsTable.profileB');
            expect(rowText('chart-legend-b')).toContain('6 m');
            expect(rowText('chart-legend-b')).not.toContain('29:00');
        });

        it('draws profile B samples in its line colors', async () => {
            await hover();

            const sample = row('chart-legend-b').querySelector('.legend-marker') as HTMLElement;
            expect(getComputedStyle(sample).borderTopColor).toBe(ChartPlotterFactory.depthLineColorB);
        });

        it('clears hovered values on unhover', async () => {
            await hover();

            component.plotlyHoverLeave();
            await fixture.whenStable();

            expect(rowText('chart-legend-time')).toBe('');
            expect(rowText('chart-legend-a')).toBe('');
            expect(rowText('chart-legend-b')).toBe('');
        });

        // touch devices don't always send unhover, values of other time alignment would be stale
        it('clears hovered values when profiles alignment changes', async () => {
            await hover();

            page.alignByEndButton.click();
            await fixture.whenStable();

            expect(rowText('chart-legend-a')).toBe('');
        });

        it('hides plotly hover box', async () => {
            // lets Plotly promises settle
            await new Promise((resolve) => setTimeout(resolve));

            const plot = document.getElementById('diveplotdiff') as unknown as { layout: Partial<Plotly.Layout> };
            expect(plot.layout.hovermode).toBe('x');
        });
    });
});
