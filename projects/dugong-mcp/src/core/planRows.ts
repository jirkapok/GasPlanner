import { CircuitType, Options, PlanFactory, Precision, Segment, Segments, Tank, Time, TravelFactory } from 'scuba-physics';
import { PlanDiveInput } from './planDiveInput';

/** The app plan of the dive */
export interface PlanRows {
    plan: Segments;
    /** For each plan segment, true for travel not described by the input */
    added: boolean[];
    errors: string[];
}

const failedRows = (errors: string[]): PlanRows => ({ plan: new Segments(), added: [], errors });

/** The same as Plan.notEnoughTime in the app, the bottom segment of single level plan has no time left after the descent */
const notEnoughTime = (plan: Segments): boolean => plan.items[1].duration === 0;

/** The app message shown for not enough time */
const notEnoughTimeMessage = (plan: Segments): string => {
    const minimumDuration = Math.round(Time.toMinutes(plan.duration) + 1);
    return `Not enough time to realize the dive (duration needs to be at least ${minimumDuration} min)! Set longer planned dive time.`;
};

const singleLevelRows = (depth: number, bottomTime: number, tank: Tank, options: Options): PlanRows => {
    const plan = PlanFactory.createPlan(depth, bottomTime, tank, options);

    if (notEnoughTime(plan)) {
        return failedRows([notEnoughTimeMessage(plan)]);
    }

    return { plan, added: plan.items.map(() => false), errors: [] };
};

const multilevelRows = (source: NonNullable<PlanDiveInput['segments']>, tanks: Tank[], options: Options): PlanRows => {
    const rows = source.map(s => ({
        startDepth: s.startDepth,
        endDepth: s.endDepth,
        duration: Time.toSeconds(s.duration),
        tank: tanks[(s.tank ?? 1) - 1]
    }));
    const travel = TravelFactory.addMissingTravel(rows, options);

    if (travel.shortRows.length > 0) {
        return failedRows(travel.shortRows.map(r => {
            const minimum = Precision.ceil(Time.toMinutes(r.travelDuration), 1);
            return `segments.${r.index}.duration: Must be longer than ${minimum} min, the travel to ${r.depth} m is part of it`;
        }));
    }

    const plan = new Segments();
    travel.rows.forEach(r => plan.add(r.endDepth, r.tank, r.duration));
    return { plan, added: travel.rows.map(r => r.added), errors: [] };
};

/** Builds the plan the same way as the application would hold it */
export const createPlanRows = (input: PlanDiveInput, tanks: Tank[], options: Options): PlanRows => input.segments ?
    multilevelRows(input.segments, tanks, options) :
    singleLevelRows(input.depth ?? 0, input.bottomTime ?? 0, tanks[0], options);

/**
 * True, when the application simple view can't show the dive: anything else than one open circuit level with one air or nitrox tank,
 * reached by the descent speed. The simple view recalculates the descent, e.g. when the application is reloaded.
 */
export const isComplexDive = (tanks: Tank[], plan: Segment[], options: Options): boolean => {
    const openCircuit = options.rebreather.circuit === CircuitType.oc;
    const simpleTank = openCircuit && tanks.length === 1 && tanks[0].he === 0 && tanks[0].o2 >= 21;
    const simplePlan = plan.length === 2 && plan[0].startDepth === 0 && plan[0].endDepth > 0 &&
        plan[1].startDepth === plan[0].endDepth && plan[1].endDepth === plan[0].endDepth &&
        plan[0].duration === PlanFactory.descentDuration(plan[0].endDepth, options);
    return !(simpleTank && simplePlan);
};
