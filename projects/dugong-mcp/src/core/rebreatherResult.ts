import {
    BreathingModelFactory, ClosedCircuitBreathing, DepthConverterFactory, Diver, EventDto, GasMixtures, Options, Precision, Segment,
    Segments, Tank
} from 'scuba-physics';
import { profileTable, SetpointAt } from './profileTable';
import { RebreatherInput } from './rebreatherInput';
import { PlanDiveResult, TankRole } from './planDiveResult';

/** At least one and at most two decimals, as the application formats ppO2 limits */
const limit = (value: number): string => value.toFixed(2).replace(/0$/, '');

/** English text of the application dive issue "loopPpO2OutOfRange" */
export const loopPpO2Message = (event: EventDto, options: Options): string =>
    `Rebreather loop ppO2 ${(event.value ?? 0).toFixed(2)} bar is out of the safe range ${GasMixtures.minPpO2.toFixed(2)} - ` +
    `${limit(options.maxPpO2)} bar (decompression ${limit(options.maxDecoPpO2)} bar)! ` +
    'Change the setpoint or use diluent with different oxygen content.';

/** The grouping of the application consumed gas, see DiveSchedule.rebreatherTanks in the planner */
const closedCircuitRole = (index: number): TankRole => {
    const roles: TankRole[] = ['diluent', 'oxygen'];
    return roles[index] ?? 'bailout';
};

const pscrRole = (tank: Tank, plan: Segments): TankRole => plan.items.some(s => s.tank === tank) ? 'supply' : 'bailout';

const tankRole = (rebreather: RebreatherInput, tanks: Tank[], index: number, plan: Segments): TankRole =>
    rebreather.circuit === 'pscr' ? pscrRole(tanks[index], plan) : closedCircuitRole(index);

/** The setpoint column of the application way points table, see StopsFilter in the planner. Only mCCR and eCCR hold one. */
const setpoints = (options: Options, ascentStart: number): SetpointAt => {
    const depthConverter = new DepthConverterFactory(options).create();
    // the held setpoint doesn't depend on the diver and tanks
    const breathing = BreathingModelFactory.create(options, Diver.defaultSac, [], depthConverter);

    if (!(breathing instanceof ClosedCircuitBreathing)) {
        return () => undefined;
    }

    return (segment, startTime) => breathing.setpoint(segment.endDepth, startTime >= ascentStart);
};

/** The dive till the ascent start continued by the emergency ascent, as the application "Bailout profile" */
const bailoutTable = (calculated: Segment[], emergencyAscent: Segment[], ascentStart: number, setpointAt: SetpointAt): string => {
    let runTime = 0;
    const planned = calculated.filter(s => {
        runTime = Precision.roundTwoDecimals(runTime + s.duration);
        return runTime <= ascentStart;
    });
    // the bailout is breathed as open circuit
    const loopOnly: SetpointAt = (segment, startTime) => startTime < ascentStart ? setpointAt(segment, startTime) : undefined;
    return profileTable([...planned, ...emergencyAscent], loopOnly);
};

/** The calculated parts of a rebreather dive */
export interface RebreatherDive {
    rebreather?: RebreatherInput;
    options: Options;
    tanks: Tank[];
    /** the user defined plan */
    plan: Segments;
    calculated: Segment[];
    emergencyAscent: Segment[];
}

/** Adds the rebreather values to the result, unchanged for open circuit */
export const withRebreather = (result: PlanDiveResult, dive: RebreatherDive): PlanDiveResult => {
    const rebreather = dive.rebreather;

    if (!rebreather) {
        return result;
    }

    const withRoles = result.tanks.map((t, index) => ({ ...t, role: tankRole(rebreather, dive.tanks, index, dive.plan) }));
    // the run times are rounded, so float noise of the start would drop the last planned segment
    const ascentStart = Precision.roundTwoDecimals(dive.plan.startAscentTime);
    const setpointAt = setpoints(dive.options, ascentStart);
    return {
        ...result,
        circuit: rebreather.circuit,
        tanks: withRoles,
        profileTable: profileTable(dive.calculated, setpointAt),
        bailoutProfileTable: bailoutTable(dive.calculated, dive.emergencyAscent, ascentStart, setpointAt)
    };
};
