import { Precision, ShareDiveDto, ShareUrlEncoder } from 'scuba-physics';

const applicationUrl = 'https://dugong.online/?';

export interface ShareLink {
    /** Missing, when the application can't open the same dive */
    shareUrl?: string;
    /** Why there is no link */
    reasons: string[];
}

const isWhole = (...values: number[]): boolean => values.every(v => Number.isInteger(v));

// tolerates float noise, e.g. default stress RMV 13.3 * 1.5 = 19.950000000000003
const hasDecimals = (value: number, decimals: number): boolean => Math.abs(Precision.round(value, decimals) - value) > 1e-9;

/**
 * Values, which the application refuses or changes, when loading a link.
 * See PlanValidation and SettingsNormalizationService in the planner.
 */
const differences = (dive: ShareDiveDto): string[] => {
    const { options, diver, plan, tanks } = dive;
    const speeds = [options.descentSpeed, options.ascentSpeed50perc, options.ascentSpeed50percTo6m, options.ascentSpeed6m];
    const checks: [boolean, string][] = [
        [options.gasSwitchDuration > 10, 'gas switch duration is over 10 min'],
        [options.gfLow > 1 || options.gfHigh > 1, 'gradient factor is over 100 %'],
        [diver.stressRmv > 90, 'stress RMV is over 90 l/min'],
        [plan.some(s => s.duration < 1), 'a segment is shorter than 1 s'],
        [!isWhole(...plan.flatMap(s => [s.startDepth, s.endDepth])), 'segment depth is not in whole meters'],
        [!isWhole(...tanks.map(t => t.startPressure)), 'tank start pressure is not in whole bars'],
        [!isWhole(options.altitude), 'altitude is not in whole meters'],
        [!isWhole(...speeds), 'speed is not in whole meters/minute'],
        [!isWhole(options.lastStopDepth), 'last stop depth is not in whole meters'],
        [!isWhole(options.maxEND), 'maximum narcotic depth is not in whole meters'],
        [!isWhole(options.decoStopDistance), 'deco stop distance is not in whole meters'],
        [tanks.some(t => hasDecimals(t.size, 1)), 'tank size has more than 1 decimal'],
        [hasDecimals(diver.rmv, 2) || hasDecimals(diver.stressRmv, 2), 'RMV or stress RMV has more than 2 decimals']
    ];

    return checks.filter(([differs]) => differs).map(([, reason]) => reason);
};

/** Link opening the dive in the application, values in metric units */
export const createShareLink = (dive: ShareDiveDto, isComplex: boolean): ShareLink => {
    const reasons = differences(dive);

    if (reasons.length > 0) {
        return { reasons };
    }

    return { shareUrl: applicationUrl + ShareUrlEncoder.toQuery(dive, { isComplex, imperialUnits: false }), reasons };
};
