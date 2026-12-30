import { planDive } from './planDive';
import { appReference } from './planDive.testing';
import { PlanDiveInput } from './planDiveInput';
import { PlanDiveResult, summaryText } from './planDiveResult';
import { planDiveToolDescription } from './planDiveTool';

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

describe('plan_dive rebreather tables and link', () => {
    const diluent = { size: 3, startPressure: 200, o2: 21, he: 35 };
    const oxygen = { size: 3, startPressure: 200, o2: 100 };
    const bailout = { size: 11, startPressure: 200, o2: 50 };
    const eccr: PlanDiveInput = {
        depth: 45, bottomTime: 25, tanks: [diluent, oxygen, bailout], rebreather: { circuit: 'eccr' }
    };
    const rows = (table: string | undefined): string[] => table?.split('\n').slice(2) ?? [];

    it('shows the setpoints of the loop', () => {
        const table = rows(planDive(eccr).profileTable);

        expect(table[0]).toContain('| Helitrox 21/35 SP 1.10 |');
        expect(table.at(-1)).toContain('SP 1.30');
    });

    it('shows no setpoint for pSCR', () => {
        const supply = { size: 11, startPressure: 200, o2: 32 };
        const result = planDive({ depth: 30, bottomTime: 40, tanks: [supply], rebreather: { circuit: 'pscr' } });

        expect(result.profileTable).not.toContain('SP ');
    });

    it('has the bailout profile breathed from the bailout tanks', () => {
        const result = planDive(eccr);
        const table = rows(result.bailoutProfileTable);

        expect(table.slice(0, 2)).toEqual(rows(result.profileTable).slice(0, 2));
        expect(table.slice(2).join('\n')).not.toContain('SP ');
        expect(table.at(-1)).toContain('| ↑ | 0 |');
        expect(table.some(r => r.includes('| ⇄ |') && r.includes('| EAN50 |'))).toBe(true);
    });

    it('keeps the bottom in the bailout profile with float noise in the bottom time', () => {
        const result = planDive({ ...eccr, depth: 30, bottomTime: 16.4 });

        expect(rows(result.bailoutProfileTable).slice(0, 2)).toEqual(rows(result.profileTable).slice(0, 2));
    });

    it('links the rebreather dive to the complex view', () => {
        const single = { ...eccr, tanks: [{ size: 3, startPressure: 200, o2: 21 }, oxygen] };

        expect(planDive(single).shareUrl).toMatch(/&r=4,8,1,0\.8,6,1\.3,0\.7,1\.1,1\.3,20&ao=1,0$/);
    });

    it.each<[string, PlanDiveInput['rebreather']]>([
        ['injection ratio', { circuit: 'pscr', injectionRatio: 8.25 }],
        ['setpoint', { circuit: 'mccr', setpoint: 1.234 }],
        ['oxygen flow', { circuit: 'mccr', o2Flow: 0.801 }],
        ['loop volume', { circuit: 'eccr', loopVolume: 6.001 }],
        ['metabolic O2', { circuit: 'eccr', metabolicO2: 1.001 }],
        ['setpoint switch depth', { circuit: 'eccr', setpointSwitchDepth: 15.5 }]
    ])('has no link for %s with too many decimals', (name, rebreather) => {
        const result = planDive({ ...eccr, rebreather });

        expect(result.shareUrl).toBeUndefined();
        expect(result.shareUrlReasons.join(' ')).toContain(name);
    });

    it('tells the AI how to read the reserve of a rebreather', () => {
        expect(planDiveToolDescription).toContain('never derive bailout tank sizes from their reservePressure');
    });

    it('describes the rebreather dive in the summary', () => {
        const result = planDive(eccr);
        const text = summaryText(result);

        expect(text).toContain('Rebreather eCCR');
        expect(text).toContain('Bailout profile, open circuit from the problem at the bottom:');
        expect(text).toContain(result.bailoutProfileTable);
        expect(text).toContain('- 1. diluent, 3 l Helitrox 21/35');
    });
});
