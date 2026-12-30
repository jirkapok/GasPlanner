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

    /** The deepest ceiling of each equal time slot, so the deepest one of the dive is never lost */
    private static sampleCeilings(ceilings: Ceiling[]): ProfileChartCeiling[] {
        // not using the notAtSurface getter, ceilings received from a worker are plain objects
        if (!ceilings.some(c => c.depth > 0)) {
            return [];
        }

        const slotSize = Math.ceil(ceilings.length / maxCeilingSamples);
        const slots = Math.ceil(ceilings.length / slotSize);
        return Array.from({ length: slots }, (_, slot) => {
            const samples = ceilings.slice(slot * slotSize, (slot + 1) * slotSize);
            return ProfileChartDataFactory.deepest(samples);
        });
    }

    private static deepest(ceilings: Ceiling[]): ProfileChartCeiling {
        const deepest = ceilings.reduce((found, current) => current.depth > found.depth ? current : found);
        return { second: deepest.time, depth: Precision.round(deepest.depth, 2) };
    }
}
