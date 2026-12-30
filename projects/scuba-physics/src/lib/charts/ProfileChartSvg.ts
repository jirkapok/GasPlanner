import { AverageDepth } from '../depths/AverageDepth';
import { Segment } from '../depths/Segments';
import { StandardGases } from '../gases/StandardGases';
import { Time } from '../physics/Time';
import { ChartAxis } from './chartScale';
import { ProfileChartData } from './ProfileChartData';

const width = 800;
const height = 450;
const plot = { left: 60, right: 780, top: 40, bottom: 400 };
const timeSteps = [1, 2, 5, 10, 15, 20, 30, 60, 120, 240];
const depthSteps = [1, 2, 3, 5, 10, 15, 20, 30, 50, 100];
/** enough for a smooth line of average depth */
const averageSamples = 200;

// the same colors as the application chart
const colors = {
    depth: 'rgb(31, 119, 180)',
    averageDepth: 'rgb(62, 157, 223)',
    ceiling: 'rgb(255, 160, 73)',
    eventFill: 'rgba(31, 119, 180, 0.5)',
    eventLine: 'rgba(31, 119, 180, 0.7)',
    grid: '#dddddd',
    text: '#333333'
};

interface Axes {
    /** minutes */
    time: ChartAxis;
    /** meters, grows downwards */
    depth: ChartAxis;
}

/** Point of the chart, time in seconds and depth in meters */
interface ChartPoint {
    second: number;
    depth: number;
}

const escapeXml = (value: string): string => value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const toPoints = (axes: Axes, source: ChartPoint[]): string => source.map(point => {
    const x = axes.time.position(Time.toMinutes(point.second));
    const y = axes.depth.position(point.depth);
    return `${x},${y}`;
}).join(' ');

const text = (x: number, y: number, content: string, attributes = ''): string =>
    `<text x="${x}" y="${y}" ${attributes}>${escapeXml(content)}</text>`;

const createDepthAxis = (maxDepth: number): ChartAxis => {
    const step = ChartAxis.selectStep(maxDepth, depthSteps, 8);
    const max = Math.max(Math.ceil(maxDepth / step), 1) * step;
    return new ChartAxis(max, step, plot.top, plot.bottom);
};

const createAxes = (data: ProfileChartData): Axes => {
    const seconds = data.segments.reduce((sum, s) => sum + s.seconds, 0);
    const minutes = Time.toMinutes(seconds) || 1;
    const depths = data.segments.flatMap(s => [s.startDepth, s.endDepth]);
    const maxDepth = Math.max(...depths);
    const timeStep = ChartAxis.selectStep(minutes, timeSteps, 12);
    return {
        time: new ChartAxis(minutes, timeStep, plot.left, plot.right),
        depth: createDepthAxis(maxDepth)
    };
};

const timeTicks = (axis: ChartAxis): string => axis.ticks.map(tick => {
    const x = axis.position(tick);
    const line = `<line x1="${x}" y1="${plot.top}" x2="${x}" y2="${plot.bottom}" stroke="${colors.grid}"/>`;
    return line + text(x, plot.bottom + 18, `${tick}`, 'class="time-tick" text-anchor="middle"');
}).join('');

const depthTicks = (axis: ChartAxis): string => axis.ticks.map(tick => {
    const y = axis.position(tick);
    const line = `<line x1="${plot.left}" y1="${y}" x2="${plot.right}" y2="${y}" stroke="${colors.grid}"/>`;
    return line + text(plot.left - 8, y + 4, `${tick}`, 'class="depth-tick" text-anchor="end"');
}).join('');

const axisTitles = (): string => {
    const time = text((plot.left + plot.right) / 2, height - 12, 'Time [min]', 'text-anchor="middle"');
    const middle = (plot.top + plot.bottom) / 2;
    const depth = text(16, middle, 'Depth [m]', `text-anchor="middle" transform="rotate(-90 16 ${middle})"`);
    return time + depth;
};

const ceilingArea = (axes: Axes, data: ProfileChartData): string => {
    if (data.ceilings.length === 0) {
        return '';
    }

    const first = { second: data.ceilings[0].second, depth: 0 };
    const last = { second: data.ceilings[data.ceilings.length - 1].second, depth: 0 };
    const points = toPoints(axes, [first, ...data.ceilings, last]);
    return `<polygon class="ceiling" points="${points}" fill="${colors.ceiling}" fill-opacity="0.5" stroke="${colors.ceiling}"/>`;
};

const depthPoints = (data: ProfileChartData): ChartPoint[] => {
    let second = 0;
    const ends = data.segments.map(s => {
        second += s.seconds;
        return { second, depth: s.endDepth };
    });
    return [{ second: 0, depth: data.segments[0].startDepth }, ...ends];
};

const depthLine = (axes: Axes, data: ProfileChartData): string => {
    const source = depthPoints(data);
    const points = toPoints(axes, source);
    return `<polyline class="depth" points="${points}" fill="none" stroke="${colors.depth}" stroke-width="2"/>`;
};

/** Running average depth, the same as the application shows */
const averagePoints = (data: ProfileChartData): ChartPoint[] => {
    const segments = data.segments.map(s => new Segment(s.startDepth, s.endDepth, StandardGases.air, s.seconds));
    const averages = new AverageDepth().forProfile(segments);
    const step = Math.max(Math.ceil(averages.length / averageSamples), 1);
    const points = averages.map((depth, second) => ({ second, depth }));
    return points.filter((point, index) => index % step === 0 || index === points.length - 1);
};

const averageLine = (axes: Axes, data: ProfileChartData): string => {
    const source = averagePoints(data);
    const points = toPoints(axes, source);
    return `<polyline class="average-depth" points="${points}" fill="none" stroke="${colors.averageDepth}" ` +
        'stroke-width="2" stroke-dasharray="3 4"/>';
};

const gasSwitchMark = (x: number, y: number): string =>
    `<circle cx="${x}" cy="${y}" r="4" fill="${colors.eventFill}" stroke="${colors.eventLine}" stroke-width="2"/>`;

const gasSwitches = (axes: Axes, data: ProfileChartData): string => data.gasSwitches.map(change => {
    const x = axes.time.position(Time.toMinutes(change.second));
    const y = axes.depth.position(change.depth);
    const label = text(x + 6, y - 8, change.gas);
    return `<g class="gas-switch">${gasSwitchMark(x, y)}${label}</g>`;
}).join('');

const legendLine = (x: number, color: string, style = ''): string =>
    `<line x1="${x}" y1="20" x2="${x + 24}" y2="20" stroke="${color}" stroke-width="3" ${style}/>`;

const legend = (): string => [
    legendLine(plot.left, colors.depth), text(plot.left + 30, 24, 'Depth'),
    legendLine(170, colors.averageDepth, 'stroke-dasharray="3 4"'), text(200, 24, 'Avg. depth'),
    legendLine(300, colors.ceiling), text(330, 24, 'Ceiling'),
    gasSwitchMark(422, 20), text(432, 24, 'Gas switch')
].join('');

/**
 * Self contained SVG image of the dive profile: depth, ceiling, average depth and gas switches.
 * Empty text for dive without profile.
 */
export const profileChartSvg = (data: ProfileChartData): string => {
    if (data.segments.length === 0) {
        return '';
    }

    const axes = createAxes(data);
    const content = [
        `<rect width="${width}" height="${height}" fill="#ffffff"/>`,
        timeTicks(axes.time),
        depthTicks(axes.depth),
        axisTitles(),
        ceilingArea(axes, data),
        averageLine(axes, data),
        depthLine(axes, data),
        gasSwitches(axes, data),
        legend()
    ].join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" ` +
        `font-family="sans-serif" font-size="12" fill="${colors.text}">${content}</svg>`;
};
