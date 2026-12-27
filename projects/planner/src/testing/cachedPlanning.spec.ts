import { BuhlmannAlgorithm } from 'scuba-physics';
import { PlanningTasks } from '../app/workers/planning.tasks';
import { UnitConversion } from '../app/shared/UnitConversion';
import { ReloadDispatcher } from '../app/shared/reloadDispatcher';
import { DiveSchedules } from '../app/shared/dive.schedules';
import { PlanRequestFactory } from '../app/shared/planRequestFactory';
import { englishCircuitNames } from '../app/shared/circuit-names.testing';
import { ProfileRequestDto, ProfileResultDto } from '../app/shared/serialization.model';
import { withCachedPlanning } from './cachedPlanning.testing';

describe('Cached planning', () => {
    const createRequest = (depth: number): ProfileRequestDto => {
        const schedules = new DiveSchedules(new UnitConversion(), new ReloadDispatcher(), englishCircuitNames());
        const dive = schedules.selected;
        dive.depths.plannedDepth = depth;
        return PlanRequestFactory.create(dive, schedules.previousDiveTissues(dive.id));
    };

    const calculate = (request: ProfileRequestDto): ProfileResultDto =>
        withCachedPlanning(() => PlanningTasks.calculateDecompression(request));

    it('provides the same result as the calculation', () => {
        const request = createRequest(31);
        const expected = PlanningTasks.calculateDecompression(request);

        calculate(request);

        expect(calculate(request)).toEqual(expected);
    });

    it('calculates the same request only once', () => {
        const request = createRequest(32);
        const algorithm = vi.spyOn(BuhlmannAlgorithm.prototype, 'decompression');
        const first = calculate(request);
        const second = calculate(request);

        expect(algorithm).toHaveBeenCalledTimes(1);
        expect(second).not.toBe(first);
        expect(second).toEqual(first);
    });

    it('calculates different requests separately', () => {
        const shallow = calculate(createRequest(10));
        const deep = calculate(createRequest(40));

        expect(deep).not.toEqual(shallow);
    });

    it('doesn\'t share changes of the result', () => {
        const request = createRequest(33);
        calculate(request).profile.segments.length = 0;

        expect(calculate(request).profile.segments.length).toBeGreaterThan(0);
    });

    it('restores the tasks after the action', () => {
        const task = (): unknown => Object.getOwnPropertyDescriptor(PlanningTasks, 'calculateDecompression')?.value;
        const original = task();

        calculate(createRequest(34));

        expect(task()).toBe(original);
    });

    it('refuses already spied task and keeps the spy', () => {
        const request = createRequest(35);
        const spy = vi.spyOn(PlanningTasks, 'calculateDecompression');

        expect(() => calculate(request)).toThrowError(/calculateDecompression is already spied/);

        PlanningTasks.calculateDecompression(request);
        expect(spy).toHaveBeenCalledTimes(1);
    });
});
