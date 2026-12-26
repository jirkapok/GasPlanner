import type * as PlotlyTypes from 'plotly.js-dist';

/** Plotly is too big for the initial bundle, it is downloaded on the first usage and cached by the browser module loader. */
export class PlotlyLoader {
    private static plotly?: Promise<typeof PlotlyTypes>;

    public static load(): Promise<typeof PlotlyTypes> {
        PlotlyLoader.plotly ??= import('plotly.js-dist').then(module => PlotlyLoader.unwrap(module));
        return PlotlyLoader.plotly;
    }

    /** Depending on the bundler, the CommonJS library functions are exposed only as the default export of the module namespace. */
    public static unwrap(module: typeof PlotlyTypes): typeof PlotlyTypes {
        const wrapped = module as unknown as { default?: typeof PlotlyTypes };
        return typeof module.react === 'function' ? module : (wrapped.default ?? module);
    }
}
