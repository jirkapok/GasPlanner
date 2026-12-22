import type * as PlotlyTypes from 'plotly.js-dist';

/** Plotly is too big for the initial bundle, it is downloaded on the first usage and cached by the browser module loader. */
export class PlotlyLoader {
    private static plotly?: Promise<typeof PlotlyTypes>;

    public static load(): Promise<typeof PlotlyTypes> {
        PlotlyLoader.plotly ??= import('plotly.js-dist');
        return PlotlyLoader.plotly;
    }
}
