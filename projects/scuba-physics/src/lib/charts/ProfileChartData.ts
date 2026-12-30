import { Ceiling } from '../algorithm/CalculatedProfile';
import { Precision } from '../common/precision';
import { Segment } from '../depths/Segments';

export interface ProfileChartSegment {
    /** m */
    startDepth: number;
    /** m */
    endDepth: number;
    seconds: number;
    gas: string;
}

export interface ProfileChartCeiling {
    /** from the start of the dive */
    second: number;
    /** m */
    depth: number;
}

export interface ProfileChartGasSwitch extends ProfileChartCeiling {
    /** the gas switched to */
    gas: string;
}

/** Everything needed to draw the chart of a calculated dive profile, small enough to be sent over wire */
export interface ProfileChartData {
    segments: ProfileChartSegment[];
    /** sampled, empty when the dive has no ceiling */
    ceilings: ProfileChartCeiling[];
    gasSwitches: ProfileChartGasSwitch[];
}

export const maxCeilingSamples = 60;
/** meters, not visible in the chart */
const ceilingTolerance = 0.1;

export class ProfileChartDataFactory {
    /**
     * @param segments not null calculated profile, the segments follow each other
     * @param ceilings not null ceilings of the profile ordered by time
     */
    public static create(segments: Segment[], ceilings: Ceiling[]): ProfileChartData {
        return {
            segments: segments.map(s => ProfileChartDataFactory.toSegment(s)),
            ceilings: ProfileChartDataFactory.sampleCeilings(ceilings),
            gasSwitches: ProfileChartDataFactory.gasSwitches(segments)
        };
    }

    private static toSegment(segment: Segment): ProfileChartSegment {
        return {
            startDepth: Precision.round(segment.startDepth, 2),
            endDepth: Precision.round(segment.endDepth, 2),
            seconds: Precision.round(segment.duration, 2),
            gas: segment.gas.name
        };
    }

    private static gasSwitches(segments: Segment[]): ProfileChartGasSwitch[] {
        const switches: ProfileChartGasSwitch[] = [];
        let second = 0;

        segments.forEach((segment, index) => {
            const gas = segment.gas.name;

            if (index > 0 && segments[index - 1].gas.name !== gas) {
                switches.push({ second: Precision.round(second, 2), depth: Precision.round(segment.startDepth, 2), gas });
            }

            second += segment.duration;
        });

        return switches;
    }

    /**
     * Points of the ceiling line which keep its shape: starts with both ends and the deepest ceiling,
     * then adds the ceiling farthest from the line, until the line is precise enough or the samples are used up.
     */
    private static sampleCeilings(ceilings: Ceiling[]): ProfileChartCeiling[] {
        // not using the notAtSurface getter, ceilings received from a worker are plain objects
        if (!ceilings.some(c => c.depth > 0)) {
            return [];
        }

        const kept = ProfileChartDataFactory.initialSamples(ceilings);
        let farthest = ProfileChartDataFactory.farthestFromLine(ceilings, kept);

        while (farthest !== undefined && kept.length < maxCeilingSamples) {
            kept.push(farthest);
            kept.sort((first, second) => first - second);
            farthest = ProfileChartDataFactory.farthestFromLine(ceilings, kept);
        }

        return kept.map(index => ProfileChartDataFactory.toCeiling(ceilings[index]));
    }

    /** Ordered indexes of the first, the deepest and the last ceiling */
    private static initialSamples(ceilings: Ceiling[]): number[] {
        const deepest = ceilings.reduce((found, current, index) => current.depth > ceilings[found].depth ? index : found, 0);
        const indexes = new Set([0, deepest, ceilings.length - 1]);
        return Array.from(indexes);
    }

    /** Index of the ceiling with the largest distance from the line, undefined when all are within tolerance */
    private static farthestFromLine(ceilings: Ceiling[], kept: number[]): number | undefined {
        let farthest: number | undefined;
        let largest = ceilingTolerance;

        for (let next = 1; next < kept.length; next++) {
            const from = ceilings[kept[next - 1]];
            const to = ceilings[kept[next]];
            const slope = (to.depth - from.depth) / (to.time - from.time);

            for (let index = kept[next - 1] + 1; index < kept[next]; index++) {
                const onLine = from.depth + slope * (ceilings[index].time - from.time);
                const distance = Math.abs(ceilings[index].depth - onLine);

                if (distance > largest) {
                    largest = distance;
                    farthest = index;
                }
            }
        }

        return farthest;
    }

    private static toCeiling(ceiling: Ceiling): ProfileChartCeiling {
        return { second: ceiling.time, depth: Precision.round(ceiling.depth, 2) };
    }
}
