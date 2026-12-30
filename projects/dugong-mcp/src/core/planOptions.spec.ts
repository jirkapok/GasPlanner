import { CnsLimits, EventType, ReserveStrategy } from 'scuba-physics';
import { planDive } from './planDive';
import { appReference } from './planDive.testing';
import { PlanDiveInput, planDiveInputSchema } from './planDiveInput';
import { createOptions } from './planOptions';

describe('plan_dive options', () => {
    const nitroxDeco: PlanDiveInput = {
        depth: 40, bottomTime: 40,
        tanks: [{ size: 24, startPressure: 230, o2: 28 }, { size: 11, startPressure: 200, o2: 100 }]
    };
    const allOptions: PlanDiveInput['options'] = {
        maxEND: 40, oxygenNarcotic: false, cnsLimits: 'revised2025', reserveStrategy: 'third',
        airBreaks: { enabled: true, oxygenDuration: 12, bottomGasDuration: 6 }, decoStopDistance: 3, roundStopsToMinutes: true
    };
    const oxygenBreaks: PlanDiveInput['options'] = { airBreaks: { enabled: true, oxygenDuration: 5, bottomGasDuration: 3 } };
    const planWith = (options: PlanDiveInput['options']) => planDive({ ...nitroxDeco, options });

    it('keeps the defaults of a new dive', () => {
        const options = createOptions();
        expect(options.maxEND).toBe(30);
        expect(options.oxygenNarcotic).toBe(true);
        expect(options.cnsLimits).toBe(CnsLimits.noaa);
        expect(options.reserveStrategy).toBe(ReserveStrategy.all);
        expect(options.airBreaks.enabled).toBe(false);
        expect(options.decoStopDistance).toBe(3);
        expect(options.roundStopsToMinutes).toBe(false);
    });

    it('applies all options of the dive options card', () => {
        const options = createOptions({ ...allOptions, decoStopDistance: 4 });
        expect(options.maxEND).toBe(40);
        expect(options.oxygenNarcotic).toBe(false);
        expect(options.cnsLimits).toBe(CnsLimits.revised2025);
        expect(options.reserveStrategy).toBe(ReserveStrategy.third);
        expect(options.airBreaks).toEqual(expect.objectContaining({ enabled: true, oxygenDuration: 12, bottomGasDuration: 6 }));
        expect(options.decoStopDistance).toBe(4);
        expect(options.roundStopsToMinutes).toBe(true);
    });

    it('plans with all options the same as the application', () => {
        const input = { ...nitroxDeco, options: allOptions };
        const result = planDive(input);
        const app = appReference(input);
        expect(result.errors).toEqual([]);
        expect(result.runtime).toBeCloseTo(app.runtime, 1);
        expect(result.cns).toBe(Math.round(app.cns));
        expect(result.tanks[0].endPressure).toBeCloseTo(app.endPressures[0], 1);
        expect(result.tanks[1].endPressure).toBeCloseTo(app.endPressures[1], 1);
    });

    it('adds back gas breaks to the oxygen decompression', () => {
        const stops = planWith(oxygenBreaks).decoStops;
        const oxygenStops = stops.filter(s => s.gas === 'Oxygen').length;
        expect(oxygenStops).toBeGreaterThan(planWith({}).decoStops.filter(s => s.gas === 'Oxygen').length);
    });

    it('ignores durations of disabled air breaks', () => {
        const disabled = planWith({ airBreaks: { enabled: false, oxygenDuration: 5, bottomGasDuration: 3 } });
        expect(disabled.decoStops).toEqual(planWith({}).decoStops);
    });

    it('doesn\'t change dive without oxygen by air breaks', () => {
        const air: PlanDiveInput = { depth: 40, bottomTime: 25, tanks: [{ size: 24, startPressure: 200, o2: 21 }] };
        const result = planDive({ ...air, options: oxygenBreaks });
        expect(result.decoStops).toEqual(planDive(air).decoStops);
    });

    it('rounds the stops to whole minutes', () => {
        const runtime = planWith({ roundStopsToMinutes: true }).runtime;
        expect(runtime).toBeGreaterThan(planWith({}).runtime);
    });

    it('increases reserve of the thirds strategy', () => {
        const reserve = planWith({ reserveStrategy: 'third' }).tanks[0].reservePressure;
        expect(reserve).toBeGreaterThan(planWith({}).tanks[0].reservePressure);
    });

    it('plans stop distance different from the last stop depth', () => {
        const result = planWith({ decoStopDistance: 10 });
        expect(result.errors).toEqual([]);
        expect(result.decoStops.length).toBeGreaterThan(0);
    });

    it('reports gas used below the maximum narcotic depth', () => {
        const events = planWith({ maxEND: 30 }).events.map(e => e.type);
        expect(events).toContain(EventType[EventType.maxEndExceeded]);
        expect(planWith({ maxEND: 50 }).events.map(e => e.type)).not.toContain(EventType[EventType.maxEndExceeded]);
    });
});

describe('plan_dive reserve strategy instructions', () => {
    it('tells the AI, that there is no turn pressure in the result', () => {
        const options = planDiveInputSchema.shape.options.unwrap();
        const description = options.shape.reserveStrategy.unwrap().description;
        expect(description).toContain('no turn pressure');
        expect(description).toContain('third out, third back');
    });
});
