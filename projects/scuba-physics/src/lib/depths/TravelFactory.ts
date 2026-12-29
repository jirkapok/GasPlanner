import { Options } from '../algorithm/Options';
import { Tank } from '../consumption/Tanks';
import { PlanFactory } from './PlanFactory';

export interface PlanRow {
    /** meters */
    startDepth: number;
    /** meters */
    endDepth: number;
    /** seconds */
    duration: number;
    tank: Tank;
}

export interface PlannedRow extends PlanRow {
    /** Travel not described by the input */
    added: boolean;
}

/** Input row too short to contain the travel leading to it */
export interface ShortRow {
    /** 0 based index of the input row */
    index: number;
    /** seconds */
    travelDuration: number;
    /** travel target in meters */
    depth: number;
}

export class TravelFactory {
    /**
     * Adds travel, where the first row doesn't start at surface or a row doesn't start at end of the previous one.
     * The travel duration is taken from the row it leads to, so the total duration doesn't change.
     * The added descent from surface is breathed from that row tank, any other travel from the previous row tank.
     * In case there are short rows, no rows are returned.
     */
    public static addMissingTravel(rows: PlanRow[], options: Options): { rows: PlannedRow[]; shortRows: ShortRow[] } {
        const planned: PlannedRow[] = [];
        const shortRows: ShortRow[] = [];
        let previous: PlanRow | undefined;

        rows.forEach((row, index) => {
            const depth = previous?.endDepth ?? 0;
            let duration = row.duration;

            if (row.startDepth !== depth) {
                const speed = row.startDepth > depth ? options.descentSpeed : options.ascentSpeed50perc;
                const travelDuration = PlanFactory.travelDuration(Math.abs(row.startDepth - depth), speed);
                duration -= travelDuration;

                if (duration <= 0) {
                    shortRows.push({ index, travelDuration, depth: row.startDepth });
                }

                const tank = previous?.tank ?? row.tank;
                planned.push({ startDepth: depth, endDepth: row.startDepth, duration: travelDuration, tank, added: true });
            }

            planned.push({ ...row, duration, added: false });
            previous = row;
        });

        return { rows: shortRows.length > 0 ? [] : planned, shortRows };
    }
}
