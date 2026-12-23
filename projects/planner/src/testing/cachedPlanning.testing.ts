import { PlanningTasks } from '../app/workers/planning.tasks';

type TaskName = 'calculateDecompression' | 'diveInfo' | 'calculateConsumption';
type Task = (request: unknown) => unknown;

const taskNames: TaskName[] = ['calculateDecompression', 'diveInfo', 'calculateConsumption'];
const results = new Map<string, unknown>();

/** JSON writes all not finite numbers as null, e.g. surface interval of the first dive is infinite */
const requestKey = (name: TaskName, request: unknown): string =>
    name + JSON.stringify(request, (_key, value: unknown) =>
        typeof value === 'number' && !Number.isFinite(value) ? String(value) : value);

/**
 * Calculation of a dive takes hundreds of milliseconds. Use it to prepare a dive needed by many tests,
 * each different dive is then calculated only once. Don't use it to test the calculation itself.
 * The tasks are replaced only during the action, so it doesn't affect spies of the tests created after it.
 * Throws if any of the tasks is already spied, since its spy would be replaced and removed.
 */
export const withCachedPlanning = <T>(action: () => T): T => {
    const tasks = PlanningTasks as unknown as Record<TaskName, Task>;
    const spied = taskNames.find(name => vi.isMockFunction(tasks[name]));

    if (spied) {
        throw new Error(`Unable to cache planning, ${spied} is already spied.`);
    }

    const spies = taskNames.map(name => {
        const calculate = tasks[name].bind(PlanningTasks);
        return vi.spyOn(tasks, name).mockImplementation(request => {
            const key = requestKey(name, request);

            if (!results.has(key)) {
                results.set(key, calculate(request));
            }

            // the same as worker, each time provides new instance
            return structuredClone(results.get(key));
        });
    });

    try {
        return action();
    } finally {
        spies.forEach(spy => spy.mockRestore());
    }
};
