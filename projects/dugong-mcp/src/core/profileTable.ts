import { GasNames, Precision, Segment, Segments, Time } from 'scuba-physics';

const header = [
    '|   | Depth [m] | Duration [min] | Run [min] | Gas |',
    '| --- | --- | --- | --- | --- |'
];

/** The symbols of the application icons */
const symbols = {
    descent: '↓',
    ascent: '↑',
    hover: '→',
    switch: '⇄'
};

const padded = (value: number): string => Math.floor(value).toString().padStart(2, '0');

/**
 * The same text as the application shows in the way points table.
 * @param longDive true, when the whole dive takes an hour or more, which pads the minutes
 */
const formatDuration = (seconds: number, longDive: boolean): string => {
    if (!seconds) {
        return '';
    }

    const minutes = Time.toMinutes(seconds) % 60;
    const paddedMinutes = longDive ? padded(minutes) : `${Math.floor(minutes)}`;
    const text = `${paddedMinutes}:${padded(seconds % 60)}`;
    const hours = Math.floor(Time.toHours(seconds));
    return hours >= 1 ? `${hours}:${text}` : text;
};

const swimSymbol = (segment: Segment, previous: Segment | undefined): string => {
    if (previous && !segment.gas.compositionEquals(previous.gas)) {
        return symbols.switch;
    }

    if (segment.startDepth === segment.endDepth) {
        return symbols.hover;
    }

    return segment.startDepth < segment.endDepth ? symbols.descent : symbols.ascent;
};

/** Setpoint in bars held at the end of the segment starting at the time in seconds, undefined without setpoint */
export type SetpointAt = (segment: Segment, startTime: number) => number | undefined;

const gasText = (segment: Segment, setpoint: number | undefined): string => {
    const gas = GasNames.nameFor(segment.gas.fO2, segment.gas.fHe);
    return setpoint ? `${gas} SP ${setpoint.toFixed(2)}` : gas;
};

/**
 * Markdown table of the calculated profile with the columns of the application "Dive way points" table.
 * Empty text for dive without profile.
 */
export const profileTable = (profile: Segment[], setpointAt: SetpointAt = () => undefined): string => {
    if (profile.length === 0) {
        return '';
    }

    const total = Segments.duration(profile);
    const longDive = Time.toHours(total) >= 1;
    let runTime = 0;

    const rows = profile.map((segment, index) => {
        const setpoint = setpointAt(segment, runTime);
        runTime = Precision.roundTwoDecimals(runTime + segment.duration);
        const symbol = swimSymbol(segment, profile[index - 1]);
        const depth = Math.round(segment.endDepth);
        const duration = formatDuration(segment.duration, longDive);
        const run = formatDuration(runTime, longDive);
        const gas = gasText(segment, setpoint);
        return `| ${symbol} | ${depth} | ${duration} | ${run} | ${gas} |`;
    });

    return [...header, ...rows].join('\n');
};
