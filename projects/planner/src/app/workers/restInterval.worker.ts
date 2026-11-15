/// <reference lib="webworker" />
import { RestIntervalRequestDto, PlanningTasks } from 'scuba-physics';

addEventListener('message', ({ data }: MessageEvent<RestIntervalRequestDto>) => {
    const response = PlanningTasks.restIntervalTissues(data);
    postMessage(response);
});
