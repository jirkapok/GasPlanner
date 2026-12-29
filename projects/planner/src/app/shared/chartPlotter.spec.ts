import { TestBed } from '@angular/core/testing';
import { ChartPlotter, ChartPlotterFactory, DiveTracesBuilder } from './chartPlotter';
import { ResamplingService } from './ResamplingService';
import { UnitConversion } from './UnitConversion';
import { DiveResults } from './diveresults';
import { WayPoint } from './wayPoint';
import { ProfileTissues, Segment, StandardGases } from 'scuba-physics';
import { provideTestTranslate } from '../../testing/translate-testing.helpers';

describe('ChartPlotterFactory', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [ResamplingService, UnitConversion, provideTestTranslate()]
        });
    });

    const createFactory = (): ChartPlotterFactory =>
        new ChartPlotterFactory(TestBed.inject(ResamplingService), TestBed.inject(UnitConversion));

    it('keeps unified hover box by default', () => {
        expect(createFactory().createLayout().hovermode).toBe('x unified');
    });

    // unified hover box is drawn even when all traces have hoverinfo 'none'
    it('uses hover mode without unified box when hover labels are hidden', () => {
        expect(createFactory().withoutHoverLabels().createLayout().hovermode).toBe('x');
    });

    // the same vertical line, which unified hover draws by default
    it('draws vertical hover line when hover labels are hidden', () => {
        const xaxis = createFactory().withoutHoverLabels().createLayout().xaxis;

        expect(xaxis.showspikes).toBe(true);
        expect(xaxis.spikemode).toBe('across');
        expect(xaxis.spikedash).toBe('dot');
        expect(xaxis.spikethickness).toBe(1.5);
        expect(xaxis.spikecolor).toBe('#444');
    });

    it('keeps default x axis spikes with unified hover box', () => {
        expect(createFactory().createLayout().xaxis.showspikes).toBeUndefined();
    });
});

describe('DiveTracesBuilder', () => {
    let factory: ChartPlotterFactory;
    const dive = new DiveResults();

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [ResamplingService, UnitConversion, provideTestTranslate()]
        });

        factory = new ChartPlotterFactory(TestBed.inject(ResamplingService), TestBed.inject(UnitConversion));
    });

    it('assigns uid per trace kind', () => {
        const traces = factory.create(() => dive).allTraces();

        expect(traces.map(t => t.uid)).toEqual(['averageDepth', 'depth', 'ceiling', 'events']);
    });

    it('has no uid prefix without name prefix', () => {
        expect(factory.create(() => dive).uidPrefix).toBe('');
    });

    it('has uid prefix of name prefix', () => {
        expect(factory.withNamePrefix('diffResultsTable.profileA').create(() => dive).uidPrefix).toBe('diffResultsTable.profileA.');
    });

    it('provides line colors for chart legend', () => {
        const builder = factory.wthDepthColor('rgb(1, 2, 3)').create(() => dive);

        expect(builder.legendColors).toEqual({
            depth: 'rgb(1, 2, 3)',
            averageDepth: 'rgb(62, 157, 223)',
            ceiling: 'rgb(255, 160, 73)',
            emergency: 'rgb(255, 77, 77)',
            event: 'rgba(31, 119, 180, 0.7)'
        });
    });

    it('prefixes uid with name prefix', () => {
        const traces = factory.withNamePrefix('diffResultsTable.profileA')
            .create(() => dive).allTraces();

        expect(traces[0].uid).toBe('diffResultsTable.profileA.averageDepth');
    });

    it('hides hover labels when requested', () => {
        const builder = factory.withoutHoverLabels().create(() => dive);
        builder.showEmergencyAscent = true;

        const traces = builder.allTraces();

        expect(traces.length).toBe(5);
        traces.forEach(t => expect(t.hoverinfo).toBe('none'));
    });

    // hovertemplate takes precedence over hoverinfo, the label would still be drawn
    it('removes hover templates when hover labels are hidden', () => {
        const builder = factory.withoutHoverLabels().create(() => dive);
        builder.showEmergencyAscent = true;

        const traces = builder.allTraces();

        traces.forEach(t => expect(t.hovertemplate).toBeUndefined());
    });

    it('keeps hover labels by default', () => {
        const traces = factory.create(() => dive).allTraces();

        traces.forEach(t => expect(t.hoverinfo).toBeUndefined());
    });

    describe('Emergency trace name', () => {
        const emergencyName = (builder: DiveTracesBuilder): string | undefined => {
            builder.showEmergencyAscent = true;
            return builder.allTraces().find(t => t.uid === 'emergency')?.name;
        };

        it('is emergency for open circuit', () => {
            const builder = factory.create(() => dive);
            expect(builder.emergencyTraceNameKey).toBe('profileChart.emergencyTraceName');
            expect(emergencyName(builder)).toBe('profileChart.emergencyTraceName');
        });

        it('is bailout for rebreather', () => {
            const builder = factory.withRebreather(() => true).create(() => dive);
            expect(builder.emergencyTraceNameKey).toBe('profileChart.bailoutTraceName');
            expect(emergencyName(builder)).toBe('profileChart.bailoutTraceName');
        });
    });

    describe('Chart end', () => {
        const fortyMinutes = 2400;
        const twoHours = 7200;

        const diveTo = (endDepth: number): DiveResults => {
            const result = new DiveResults();
            const segment = new Segment(30, endDepth, StandardGases.air, fortyMinutes);
            result.updateProfile([WayPoint.fromSegment(TestBed.inject(UnitConversion), segment)],
                ProfileTissues.createAtSurface(0), [segment]);
            return result;
        };

        it('adds rest interval to dive ending on surface', () => {
            const surfaced = diveTo(0);
            const builder = factory.withRestInterval(() => twoHours).create(() => surfaced);

            expect(builder.chartEnd).toBe(fortyMinutes + twoHours);
        });

        it('ignores rest interval when dive does not end on surface', () => {
            const submerged = diveTo(10);
            const builder = factory.withRestInterval(() => twoHours).create(() => submerged);

            expect(builder.chartEnd).toBe(fortyMinutes);
        });

        it('includes time offset', () => {
            const surfaced = diveTo(0);
            const builder = factory.withTimeOffset(() => 600).create(() => surfaced);

            expect(builder.chartEnd).toBe(fortyMinutes + 600);
        });
    });
});

// the chart component may be destroyed by navigation, before lazy loaded Plotly draws the chart
describe('ChartPlotter of removed chart element', () => {
    let sut: ChartPlotter;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [ResamplingService, UnitConversion, provideTestTranslate()]
        });

        const factory = new ChartPlotterFactory(TestBed.inject(ResamplingService), TestBed.inject(UnitConversion));
        const dive = new DiveResults();
        sut = new ChartPlotter('removed-chart', () => 0, factory, factory.create(() => dive));
    });

    it('skips plotting all charts', async () => {
        await expect(sut.plotAllCharts()).resolves.toBeUndefined();
    });

    it('skips plotting profile charts', async () => {
        await expect(sut.plotProfileChartsOnly()).resolves.toBeUndefined();
    });

    it('skips plotting cursors', async () => {
        const wayPoint = WayPoint.fromSegment(new UnitConversion(), new Segment(0, 10, StandardGases.air, 60));
        await expect(sut.plotCursors(wayPoint)).resolves.toBeUndefined();
    });
});
