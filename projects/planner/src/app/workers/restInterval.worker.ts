import { RestIntervalRequestDto } from 'scuba-physics';
/// <reference lib="webworker" />
import { PlanningTasks } from './planning.tasks';

addEventListener('message', ({ data }: MessageEvent<RestIntervalRequestDto>) => {
    const response = PlanningTasks.restIntervalTissues(data);
    postMessage(response);
});
