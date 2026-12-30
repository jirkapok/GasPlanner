import { z } from 'zod';
import { MetricRanges, RebreatherDefaults } from 'scuba-physics';
import { inRange } from './inRange';

/** Same validation ranges as the application in metric units */
const ranges = new MetricRanges();
const circuitMessage = 'circuit has to be pscr, mccr or eccr, omit rebreather for open circuit';

const setpoint = (description: string, fallback: number): z.ZodOptional<z.ZodNumber> =>
    inRange(ranges.setpoint, 'bar', `${description} in bars, default ${fallback}.`).optional();

const metabolicO2 = inRange(ranges.metabolicO2, 'l/min',
    `Oxygen consumed by the diver in liters/minute, default ${RebreatherDefaults.metabolicO2}.`).optional();

const loopVolume = inRange(ranges.loopVolume, 'l',
    `Volume of the breathing loop in liters, default ${RebreatherDefaults.loopVolume}.`).optional();

const pscrSchema = z.strictObject({
    circuit: z.literal('pscr'),
    injectionRatio: inRange(ranges.injectionRatio, '',
        `Ratio of breathed to dumped volume, default ${RebreatherDefaults.injectionRatio}.`).optional(),
    metabolicO2: metabolicO2
});

const mccrSchema = z.strictObject({
    circuit: z.literal('mccr'),
    setpoint: setpoint('Oxygen partial pressure held by the diver', RebreatherDefaults.setpoint),
    o2Flow: inRange(ranges.o2Flow, 'l/min',
        `Flow of the oxygen needle valve in liters/minute, default ${RebreatherDefaults.o2Flow}.`).optional(),
    loopVolume: loopVolume,
    metabolicO2: metabolicO2
});

const eccrSchema = z.strictObject({
    circuit: z.literal('eccr'),
    descentSetpoint: setpoint('Setpoint shallower than the switch depth', RebreatherDefaults.descentSetpoint),
    bottomSetpoint: setpoint('Setpoint deeper than the switch depth', RebreatherDefaults.bottomSetpoint),
    decoSetpoint: setpoint('Setpoint from the deepest point of the dive', RebreatherDefaults.decoSetpoint),
    setpointSwitchDepth: inRange(ranges.setpointSwitchDepth, 'm',
        `Depth of the switch from descent to bottom setpoint in meters, default ${RebreatherDefaults.setpointSwitchDepth}.`)
        .optional(),
    loopVolume: loopVolume,
    metabolicO2: metabolicO2
});

export const rebreatherSchema = z.discriminatedUnion('circuit', [pscrSchema, mccrSchema, eccrSchema], { error: circuitMessage })
    .describe('Rebreather of the dive, omit for open circuit. pSCR: the tank of a segment is the supply gas. ' +
        'mCCR and eCCR: tank 1 is the diluent, tank 2 the oxygen, the others are bailout gases.');

export type RebreatherInput = z.infer<typeof rebreatherSchema>;

/** Input values, on which the rebreather checks depend */
export interface RebreatherDive {
    rebreather?: RebreatherInput;
    tanks: { o2: number; he?: number }[];
    segments?: { tank?: number }[];
}

/** 1 based number of the closed circuit oxygen tank, see RebreatherTanks in the library */
const oxygenTankNumber = 2;

const addIssue = (context: z.RefinementCtx, path: (string | number)[], message: string): void =>
    context.addIssue({ code: 'custom', path, message });

const checkOxygenTank = (dive: RebreatherDive, circuit: string, context: z.RefinementCtx): void => {
    const oxygen = dive.tanks[oxygenTankNumber - 1];

    if (oxygen?.o2 !== 100) {
        addIssue(context, ['tanks'], `${circuit} needs pure oxygen (o2 100) as the second tank, the first one is the diluent`);
    }
};

const checkDiluents = (dive: RebreatherDive, context: z.RefinementCtx): void => {
    dive.segments?.forEach((segment, index) => {
        if (segment.tank === oxygenTankNumber) {
            addIssue(context, ['segments', index, 'tank'],
                `Tank ${oxygenTankNumber} is the oxygen of the rebreather, it can't be breathed as diluent`);
        }
    });
};

const checkSetpoints = (rebreather: RebreatherInput, context: z.RefinementCtx): void => {
    if (rebreather.circuit !== 'eccr') {
        return;
    }

    const descent = rebreather.descentSetpoint ?? RebreatherDefaults.descentSetpoint;
    const bottom = rebreather.bottomSetpoint ?? RebreatherDefaults.bottomSetpoint;

    if (descent > bottom) {
        addIssue(context, ['rebreather', 'descentSetpoint'], 'Descent setpoint must not be higher than the bottom setpoint');
    }
};

/** The same rules as PlanValidation of the application */
export const checkRebreather = (dive: RebreatherDive, context: z.RefinementCtx): void => {
    const rebreather = dive.rebreather;

    if (!rebreather || rebreather.circuit === 'pscr') {
        return;
    }

    checkOxygenTank(dive, rebreather.circuit, context);
    checkDiluents(dive, context);
    checkSetpoints(rebreather, context);
};
