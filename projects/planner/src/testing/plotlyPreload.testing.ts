import { beforeAll } from 'vitest';
import { PlotlyLoader } from '../app/shared/plotly.loader';

// The dev test bundle serves the lazy loaded Plotly slowly on the first request,
// which would otherwise exceed the timeout of the first test, that plots a chart.
beforeAll(async () => {
    await PlotlyLoader.load();
}, 120000);
