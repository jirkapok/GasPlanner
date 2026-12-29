import { Options } from '../algorithm/Options';
import { Tank } from '../consumption/Tanks';
import { Time } from '../physics/Time';
import { PlanFactory } from './PlanFactory';
import { PlanRow, TravelFactory } from './TravelFactory';

describe('Travel factory', () => {
    const tank = new Tank(15, 200, 21);
    const deco = new Tank(11, 200, 50);
    const options = new Options();
    const stay = (depth: number, minutes: number, t: Tank = tank): PlanRow =>
        ({ startDepth: depth, endDepth: depth, duration: Time.toSeconds(minutes), tank: t });

    it('takes the descent from the first row, as the simple plan', () => {
        const rows = TravelFactory.addMissingTravel([stay(30, 20)], options).rows;
        const simple = PlanFactory.createPlan(30, 20, tank, options).items;
        expect(rows.map(r => [r.startDepth, r.endDepth, r.duration, r.added]))
            .toEqual([[0, 30, simple[0].duration, true], [30, 30, simple[1].duration, false]]);
    });

    it('adds ascent between levels on the previous tank and takes it from the next row', () => {
        const rows = TravelFactory.addMissingTravel([stay(30, 20), stay(15, 20, deco)], options).rows;
        const ascent = rows[2];
        expect([ascent.startDepth, ascent.endDepth, ascent.added]).toEqual([30, 15, true]);
        expect(ascent.tank).toBe(tank);
        expect(ascent.duration).toBe(PlanFactory.travelDuration(15, options.ascentSpeed50perc));
        expect(ascent.duration + rows[3].duration).toBe(Time.toSeconds(20));
    });

    it('adds nothing to complete rows', () => {
        const input: PlanRow[] = [
            { startDepth: 0, endDepth: 30, duration: 120, tank },
            stay(30, 18),
            { startDepth: 30, endDepth: 15, duration: 600, tank }
        ];
        const rows = TravelFactory.addMissingTravel(input, options).rows;
        expect(rows).toEqual(input.map(row => ({ ...row, added: false })));
    });

    it('reports rows not longer than the travel', () => {
        const result = TravelFactory.addMissingTravel([stay(30, 1)], options);
        const travelDuration = PlanFactory.travelDuration(30, options.descentSpeed);
        expect(result.shortRows).toEqual([{ index: 0, depth: 30, travelDuration }]);
        expect(result.rows).toEqual([]);
    });
});
