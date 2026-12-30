import { z } from 'zod';
import { Diver, MetricRanges, OptionDefaults } from 'scuba-physics';

/** Same validation ranges as the application in metric units */
const ranges = new MetricRanges();
/** Gradient factors range in %, see ValidatorGroups.minGradient and maxGradient in the planner */
const gradientRange: [number, number] = [10, 120];
/** Gas switch and problem solving durations range in minutes, see ValidatorGroups.duration100 in the planner */
const duration100Range: [number, number] = [1, 100];
const defaultGfLow = OptionDefaults.gfLow * 100;
const defaultGfHigh = OptionDefaults.gfHigh * 100;

const inRange = (range: [number, number], unit: string, description: string): z.ZodNumber => {
    const message = `Must be between ${range[0]} and ${range[1]} ${unit}`.trimEnd();
    return z.number()
        .min(range[0], { error: message })
        .max(range[1], { error: message })
        .describe(description);
};

const tankSchema = z.strictObject({
    size: inRange(ranges.tankSize, 'l', 'Water volume of the tank in liters, e.g. 15 for a 15 l tank.'),
    startPressure: inRange(ranges.tankPressure, 'bar', 'Pressure of the filled tank at the start of the dive in bars.'),
    o2: inRange(ranges.trimixOxygen, '%', 'Oxygen content of the gas in %, e.g. 21 for air, 32 for EAN32.'),
    he: inRange(ranges.tankHe, '%', 'Helium content of the gas in %, default 0 (air or nitrox).').optional()
})
    .refine(tank => tank.o2 + (tank.he ?? 0) <= 100, { error: 'Oxygen and helium content together must not exceed 100 %' })
    .describe('Tank with its gas.');

const airBreaksSchema = z.strictObject({
    enabled: z.boolean().describe('True to add air breaks during long decompression on oxygen.'),
    oxygenDuration: inRange(duration100Range, 'min',
        `Maximum duration of a stop on oxygen in minutes, default ${OptionDefaults.airBreakOxygenDuration}.`).optional(),
    bottomGasDuration: inRange(duration100Range, 'min',
        `Duration of the break on the bottom gas in minutes, default ${OptionDefaults.airBreakBottomGasDuration}.`).optional()
}).describe('Air breaks, default disabled.');

const optionsSchema = z.strictObject({
    gfLow: inRange(gradientRange, '%', `Gradient factor low in %, default ${defaultGfLow}.`).optional(),
    gfHigh: inRange(gradientRange, '%', `Gradient factor high in %, default ${defaultGfHigh}.`).optional(),
    salinity: z.enum(['fresh', 'brackish', 'salt']).describe('Water salinity, default fresh.').optional(),
    altitude: inRange(ranges.altitude, 'm', `Altitude of the dive site above the sea level in meters, default ${OptionDefaults.altitude}.`)
        .optional(),
    maxPpO2: inRange(ranges.ppO2, 'bar', `Maximum oxygen partial pressure at the bottom in bars, default ${OptionDefaults.maxPpO2}.`)
        .optional(),
    maxDecoPpO2: inRange(ranges.ppO2, 'bar',
        `Maximum oxygen partial pressure during the decompression in bars, default ${OptionDefaults.maxDecoPpO2}.`).optional(),
    ascentSpeed50perc: inRange(ranges.speed, 'm/min',
        `Ascent speed from the bottom to 50 % of the average depth in meters/minute, default ${OptionDefaults.ascentSpeed50perc}.`)
        .optional(),
    ascentSpeed50percTo6m: inRange(ranges.speed, 'm/min',
        `Ascent speed from 50 % of the average depth to 6 m in meters/minute, default ${OptionDefaults.ascentSpeed50percTo6m}.`)
        .optional(),
    ascentSpeed6m: inRange(ranges.speed, 'm/min',
        `Ascent speed from 6 m to the surface in meters/minute, default ${OptionDefaults.ascentSpeed6m}.`).optional(),
    descentSpeed: inRange(ranges.speed, 'm/min', `Descent speed in meters/minute, default ${OptionDefaults.descentSpeed}.`).optional(),
    lastStopDepth: inRange(ranges.lastStopDepth, 'm',
        `Depth of the last decompression stop in meters, default ${OptionDefaults.lastStopDepth}.`).optional(),
    safetyStop: z.enum(['never', 'auto', 'always'])
        .describe('Safety stop at 3 m (5 m for last stop at 6 m): auto adds it to dives deeper than 10 m, default auto.').optional(),
    gasSwitchDuration: inRange(duration100Range, 'min',
        `Duration of a gas switch in minutes, default ${OptionDefaults.gasSwitchDuration}.`).optional(),
    problemSolvingDuration: inRange(duration100Range, 'min',
        `Time to solve a problem at the bottom before the emergency ascent in minutes, default ${OptionDefaults.problemSolvingDuration}.`)
        .optional(),
    maxEND: inRange(ranges.narcoticDepth, 'm',
        `Maximum narcotic depth in meters, deeper use of a gas is reported, default ${OptionDefaults.maxEND}.`).optional(),
    oxygenNarcotic: z.boolean().describe('Count oxygen as narcotic gas, default true.').optional(),
    cnsLimits: z.enum(['noaa', 'revised2025'])
        .describe('Oxygen toxicity (CNS) limits: NOAA or the revised limits of 2025, default noaa.').optional(),
    reserveStrategy: z.enum(['all', 'half', 'third'])
        .describe('Reserve strategy: all usable above the rock bottom, half (half out, half back, same numbers as all) ' +
            'or third (third out, third back, third kept as reserve), default all. The result has no turn pressure or turn time, ' +
            'reservePressure is not a turn pressure.').optional(),
    airBreaks: airBreaksSchema.optional(),
    decoStopDistance: inRange(ranges.decoStopDistance, 'm',
        `Distance between decompression stops in meters, default ${OptionDefaults.decoStopDistance}.`).optional(),
    roundStopsToMinutes: z.boolean().describe('Round decompression stops up to whole minutes, default false.').optional()
})
    .refine(options => (options.gfLow ?? defaultGfLow) <= (options.gfHigh ?? defaultGfHigh),
        { error: 'Gradient factor low must not be higher than gradient factor high' })
    .describe('Planning options, defaults equal to a new dive in the application.');

const diverSchema = z.strictObject({
    rmv: inRange(ranges.diverRmv, 'l/min',
        `Respiratory minute volume (surface air consumption) in liters/minute, default ${Diver.defaultSac}.`).optional(),
    stressRmv: inRange(ranges.diverRmv, 'l/min',
        'Respiratory minute volume under stress (emergency ascent) in liters/minute, default 1.5 x rmv.').optional()
}).describe('Diver gas consumption.');

const depthMessage = `Must be more than 0 m and at most ${ranges.depth[1]} m`;
const segmentDepthRange: [number, number] = [0, ranges.depth[1]];
const durationMessage = `Must be more than 0 min and at most ${ranges.duration[1]} min`;

const segmentSchema = z.strictObject({
    startDepth: inRange(segmentDepthRange, 'm', 'Depth at the start of the segment in meters.'),
    endDepth: inRange(segmentDepthRange, 'm',
        'Depth at the end of the segment in meters. Equal to startDepth it is a stay at that depth, otherwise travel.'),
    duration: z.number()
        .gt(0, { error: durationMessage })
        .max(ranges.duration[1], { error: durationMessage })
        .describe('Duration of the segment in minutes.'),
    tank: z.number()
        .int({ error: 'Must be a whole number' })
        .min(1, { error: 'Tank numbers start at 1' })
        .describe('Number of the breathed tank, the order in tanks starting at 1, default 1.')
        .optional()
}).describe('Part of the dive profile.');

/** Input of the plan_dive tool and Skill command, in metric units */
export const planDiveInputSchema = z.strictObject({
    depth: z.number()
        .gt(0, { error: depthMessage })
        .max(ranges.depth[1], { error: depthMessage })
        .describe('Maximum depth of a single level dive in meters. Use together with bottomTime, not with segments.')
        .optional(),
    bottomTime: inRange(ranges.duration, 'min',
        'Bottom time of a single level dive in minutes from the start of the dive (including the descent) to the start of the ascent.')
        .optional(),
    segments: z.array(segmentSchema)
        .min(1, { error: 'At least one segment is required' })
        .describe('Profile of a multilevel dive, instead of depth and bottomTime. The first segment starts at 0 m. ' +
            'Travel between the depths, which the segments don\'t describe, is added by the tool ' +
            'and its duration is taken from the following segment. Don\'t include the final ascent and decompression.')
        .optional(),
    tanks: z.array(tankSchema)
        .min(1, { error: 'At least one tank is required' })
        .describe('Tanks of the dive, the first one is the bottom gas, the others are decompression gases.'),
    options: optionsSchema.optional(),
    diver: diverSchema.optional()
}).superRefine((input, context) => {
    const issue = (path: (string | number)[], message: string): void => context.addIssue({ code: 'custom', path, message });
    const singleLevel = input.depth !== undefined && input.bottomTime !== undefined;
    const anySingleLevel = input.depth !== undefined || input.bottomTime !== undefined;
    const segments = input.segments;

    if (segments ? anySingleLevel : !singleLevel) {
        issue([], 'Define either depth and bottomTime, or segments, not both');
        return;
    }

    if (!segments) {
        return;
    }

    segments.forEach((segment, index) => {
        if (segment.tank !== undefined && segment.tank > input.tanks.length) {
            issue(['segments', index, 'tank'], `Unknown tank ${segment.tank}, the number of tanks is ${input.tanks.length}`);
        }
    });

    if (segments.reduce((total, s) => total + s.duration, 0) > ranges.duration[1]) {
        issue(['segments'], `Total duration must be at most ${ranges.duration[1]} min`);
    }

    if (segments.every(s => s.startDepth === 0 && s.endDepth === 0)) {
        issue(['segments'], 'At least one segment needs to be deeper than 0 m');
    }
}).describe('Open circuit dive, either single level (depth and bottomTime) or multilevel (segments).');

export type PlanDiveInput = z.infer<typeof planDiveInputSchema>;
