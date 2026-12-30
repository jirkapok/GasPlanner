import { EventDto, GasMixtures, Options, Segments, Tank } from 'scuba-physics';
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

/** Adds the rebreather values to the result, unchanged for open circuit */
export const withRebreather = (result: PlanDiveResult, rebreather: RebreatherInput | undefined, tanks: Tank[],
    plan: Segments): PlanDiveResult => {
    if (!rebreather) {
        return result;
    }

    const withRoles = result.tanks.map((t, index) => ({ ...t, role: tankRole(rebreather, tanks, index, plan) }));
    return { ...result, circuit: rebreather.circuit, tanks: withRoles };
};
