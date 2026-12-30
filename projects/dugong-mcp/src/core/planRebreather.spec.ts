import { planDive } from './planDive';
import { appReference } from './planDive.testing';
import { PlanDiveInput } from './planDiveInput';
import { PlanDiveResult } from './planDiveResult';

describe('plan_dive with rebreather', () => {
    const diluent = { size: 3, startPressure: 200, o2: 21, he: 35 };
    const oxygen = { size: 3, startPressure: 200, o2: 100 };
    const bailout = { size: 11, startPressure: 200, o2: 50 };
    const tanks = [diluent, oxygen, bailout];
    const dive = (rebreather: PlanDiveInput['rebreather']): PlanDiveInput => ({ depth: 45, bottomTime: 25, tanks, rebreather });
    const supply = { size: 11, startPressure: 200, o2: 32 };
    const pscr: PlanDiveInput = { depth: 30, bottomTime: 40, tanks: [supply, bailout], rebreather: { circuit: 'pscr' } };
    const eccr = dive({ circuit: 'eccr' });

    const stops = (result: PlanDiveResult) => result.decoStops.map(s => ({ depth: s.depth, duration: s.duration, gas: s.gas }));

    it.each([
        pscr,
        dive({ circuit: 'mccr', setpoint: 1.2, o2Flow: 0.9, loopVolume: 5 }),
        dive({ circuit: 'eccr', decoSetpoint: 1.4, metabolicO2: 1.5 })
    ])('plans the same as the application $rebreather.circuit', input => {
        const result = planDive(input);
        const expected = appReference(input);

        expect(result.errors).toEqual([]);
        expect(result.runtime).toBeCloseTo(expected.runtime, 1);
        expect(result.cns).toBe(Math.round(expected.cns));
        expect(result.otu).toBe(Math.round(expected.otu));
        expect(stops(result).map(s => s.depth)).toEqual(expected.stops.map(s => Math.round(s.depth)));
        expected.endPressures.forEach((pressure, index) => expect(result.tanks[index].endPressure).toBeCloseTo(pressure, 1));
    });

    it('uses the setpoints', () => {
        const low = planDive(dive({ circuit: 'eccr', decoSetpoint: 0.9 }));
        const high = planDive(dive({ circuit: 'eccr', decoSetpoint: 1.5 }));

        expect(low.runtime).toBeGreaterThan(high.runtime);
    });

    it('doesn\'t check the diluent as breathed gas', () => {
        const air = { size: 3, startPressure: 200, o2: 21 };
        const deep = { depth: 70, bottomTime: 10, tanks: [air, oxygen], rebreather: { circuit: 'eccr' as const } };

        expect(planDive(deep).events.map(e => e.type)).not.toContain('highPpO2');
    });

    it('reports loop ppO2 out of range', () => {
        const air = { size: 11, startPressure: 200, o2: 21 };
        const result = planDive({ ...pscr, tanks: [air] });

        const event = result.events.find(e => e.type === 'ppO2OutOfRange');
        const limits = /range 0\.18 - 1\.4 bar \(decompression 1\.6 bar\)!/;
        expect(event?.message).toMatch(/^Rebreather loop ppO2 0\.\d\d bar is out of the safe /);
        expect(event?.message).toMatch(limits);
    });

    it('names the circuit and tank roles', () => {
        const result = planDive(eccr);

        expect(result.circuit).toBe('eccr');
        expect(result.tanks.map(t => t.role)).toEqual(['diluent', 'oxygen', 'bailout']);
    });

    it('names pSCR supply and bailout tanks', () => {
        expect(planDive(pscr).tanks.map(t => t.role)).toEqual(['supply', 'bailout']);
    });

    it('doesn\'t change open circuit result', () => {
        const result = planDive({ depth: 30, bottomTime: 20, tanks: [supply] });

        expect(result.circuit).toBeUndefined();
        expect(result.tanks[0].role).toBeUndefined();
        expect(result.bailoutProfileTable).toBeUndefined();
    });
});
