import { AverageDepth } from '../depths/AverageDepth';
import { Segment } from '../depths/Segments';
import { StandardGases } from '../gases/StandardGases';
import { ProfileChartData } from './ProfileChartData';
import { profileChartSvg } from './ProfileChartSvg';

describe('Profile chart SVG', () => {
    // 20 minutes, 30 m maximum depth
    const data: ProfileChartData = {
        segments: [
            { startDepth: 0, endDepth: 30, seconds: 120, gas: 'Air' },
            { startDepth: 30, endDepth: 30, seconds: 840, gas: 'Air' },
            { startDepth: 30, endDepth: 0, seconds: 240, gas: 'EAN50' }
        ],
        ceilings: [{ second: 0, depth: 0 }, { second: 960, depth: 6 }, { second: 1200, depth: 0 }],
        gasSwitches: [{ second: 960, depth: 30, gas: 'EAN50' }]
    };

    const parse = (source: ProfileChartData): Document => {
        const svg = profileChartSvg(source);
        return new DOMParser().parseFromString(svg, 'image/svg+xml');
    };

    const points = (document: Document, selector: string): number[][] => {
        const attribute = document.querySelector(selector)?.getAttribute('points') ?? '';
        return attribute.split(' ').map(point => point.split(',').map(Number));
    };

    const texts = (document: Document, selector: string): (string | null)[] =>
        Array.from(document.querySelectorAll(selector), element => element.textContent);

    it('is well formed', () => {
        const document = parse(data);

        expect(document.querySelector('parsererror')).toBeNull();
        expect(document.documentElement.getAttribute('viewBox')).toBe('0 0 800 450');
        expect(profileChartSvg(data)).not.toContain('NaN');
    });

    it('is empty without profile', () => {
        expect(profileChartSvg({ segments: [], ceilings: [], gasSwitches: [] })).toBe('');
    });

    it('draws depth of the profile growing downwards', () => {
        const depths = points(parse(data), '.depth');

        // plot area is x 60 - 780 (20 min), y 40 - 400 (30 m)
        expect(depths).toEqual([[60, 40], [132, 400], [636, 400], [780, 40]]);
    });

    it('fills ceiling area from the surface', () => {
        const ceiling = points(parse(data), '.ceiling');

        expect(ceiling).toEqual([[60, 40], [60, 40], [636, 112], [780, 40], [780, 40]]);
    });

    it('draws no ceiling without ceilings', () => {
        const document = parse({ ...data, ceilings: [] });

        expect(document.querySelector('.ceiling')).toBeNull();
    });

    it('draws dotted line ending at the average depth of the dive', () => {
        const segments = data.segments.map(s => new Segment(s.startDepth, s.endDepth, StandardGases.air, s.seconds));
        const average = new AverageDepth();
        average.forProfile(segments);

        const document = parse(data);

        const line = points(document, '.average-depth');
        expect(document.querySelector('.average-depth')?.getAttribute('stroke-dasharray')).toBeTruthy();
        expect(line.at(-1)?.[0]).toBe(780);
        expect(line.at(-1)?.[1]).toBeCloseTo(40 + average.average * 12, 1);
        expect(line.length).toBeLessThanOrEqual(202);
    });

    it('labels gas switches with escaped gas name', () => {
        const escaped = { ...data, gasSwitches: [{ second: 960, depth: 30, gas: '<&>' }] };

        const document = parse(escaped);

        expect(document.querySelector('parsererror')).toBeNull();
        expect(texts(document, '.gas-switch text')).toEqual(['<&>']);
    });

    it('has axis titles and legend', () => {
        const all = texts(parse(data), 'text');

        expect(all).toEqual(expect.arrayContaining(['Time [min]', 'Depth [m]', 'Depth', 'Avg. depth', 'Ceiling', 'Gas switch']));
    });

    it('keeps readable count of ticks for the longest dive', () => {
        const long: ProfileChartData = {
            segments: [{ startDepth: 10, endDepth: 10, seconds: 1440 * 60, gas: 'Air' }],
            ceilings: [],
            gasSwitches: []
        };

        const document = parse(long);

        expect(texts(document, '.time-tick').length).toBeLessThanOrEqual(13);
        expect(texts(document, '.time-tick')).toContain('1440');
        expect(texts(document, '.depth-tick')).toEqual(['0', '2', '4', '6', '8', '10']);
    });
});
