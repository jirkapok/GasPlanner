import type * as PlotlyTypes from 'plotly.js-dist';
import { PlotlyLoader } from './plotly.loader';

describe('PlotlyLoader', () => {
    const fakePlotly = { react: () => Promise.resolve() } as unknown as typeof PlotlyTypes;

    it('loads plotly with its functions', async () => {
        const plotly = await PlotlyLoader.load();
        expect(typeof plotly.react).toBe('function');
        expect(typeof plotly.relayout).toBe('function');
    });

    it('uses the module namespace, when it exposes the functions', () => {
        expect(PlotlyLoader.unwrap(fakePlotly)).toBe(fakePlotly);
    });

    it('uses the default export, when the CommonJS module is wrapped only as default', () => {
        // the dev server of the E2E tests serves the pre-bundled library this way
        const wrapped = { default: fakePlotly } as unknown as typeof PlotlyTypes;
        expect(PlotlyLoader.unwrap(wrapped)).toBe(fakePlotly);
    });
});
