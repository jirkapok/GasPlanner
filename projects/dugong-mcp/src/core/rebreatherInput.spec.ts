import { planDiveInputSchema } from './planDiveInput';

describe('plan_dive rebreather input', () => {
    const diluent = { size: 3, startPressure: 200, o2: 21, he: 35 };
    const oxygen = { size: 3, startPressure: 200, o2: 100 };
    const dive = { depth: 40, bottomTime: 20, tanks: [diluent, oxygen] };

    const messages = (input: unknown): string[] =>
        planDiveInputSchema.safeParse(input).error?.issues.map(i => `${i.path.join('.')}: ${i.message}`) ?? [];

    it.each([
        { circuit: 'pscr', injectionRatio: 10, metabolicO2: 1.2 },
        { circuit: 'mccr', setpoint: 1.2, o2Flow: 0.9, loopVolume: 5, metabolicO2: 1 },
        {
            circuit: 'eccr', descentSetpoint: 0.7, bottomSetpoint: 1.2, decoSetpoint: 1.4, setpointSwitchDepth: 15,
            loopVolume: 7, metabolicO2: 1
        },
        { circuit: 'eccr' }
    ])('accepts $circuit', rebreather => {
        expect(messages({ ...dive, rebreather })).toEqual([]);
    });

    it('accepts pSCR without oxygen tank', () => {
        expect(messages({ ...dive, tanks: [diluent], rebreather: { circuit: 'pscr' } })).toEqual([]);
    });

    it.each([
        [{ circuit: 'pscr', setpoint: 1.2 }, 'rebreather'],
        [{ circuit: 'eccr', o2Flow: 1 }, 'rebreather'],
        [{ circuit: 'oc' }, 'rebreather.circuit'],
        [{ circuit: 'mccr', setpoint: 1.7 }, 'rebreather.setpoint'],
        [{ circuit: 'pscr', injectionRatio: 3 }, 'rebreather.injectionRatio']
    ])('rejects %o', (rebreather, path) => {
        expect(messages({ ...dive, rebreather })[0]).toMatch(new RegExp(`^${path}: `));
    });

    it('names the allowed circuits', () => {
        expect(messages({ ...dive, rebreather: { circuit: 'oc' } })[0])
            .toContain('circuit has to be pscr, mccr or eccr, omit rebreather for open circuit');
    });

    it.each([
        [[diluent]],
        [[diluent, { ...oxygen, o2: 80 }]],
        [[oxygen, diluent]]
    ])('requires oxygen as the second tank of closed circuit %#', tanks => {
        expect(messages({ ...dive, tanks, rebreather: { circuit: 'mccr' } }))
            .toEqual(['tanks: mccr needs pure oxygen (o2 100) as the second tank, the first one is the diluent']);
    });

    it('rejects oxygen tank breathed as diluent', () => {
        const segments = [{ startDepth: 0, endDepth: 6, duration: 2, tank: 2 }];
        expect(messages({ tanks: dive.tanks, segments, rebreather: { circuit: 'eccr' } }))
            .toEqual(['segments.0.tank: Tank 2 is the oxygen of the rebreather, it can\'t be breathed as diluent']);
    });

    it.each([
        { circuit: 'eccr', descentSetpoint: 1.2 },
        { circuit: 'eccr', descentSetpoint: 1, bottomSetpoint: 0.9 }
    ])('rejects eCCR descent setpoint above the bottom one %o', rebreather => {
        expect(messages({ ...dive, rebreather }))
            .toEqual(['rebreather.descentSetpoint: Descent setpoint must not be higher than the bottom setpoint']);
    });
});
