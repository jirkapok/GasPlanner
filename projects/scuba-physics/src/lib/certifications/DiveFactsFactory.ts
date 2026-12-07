import { Ceiling } from '../algorithm/CalculatedProfile';
import { Options } from '../algorithm/Options';
import { DepthLevels } from '../depths/DepthLevels';
import { Segment } from '../depths/Segments';
import { DepthConverterFactory } from '../physics/depth-converter';
import { Time } from '../physics/Time';
import { GasFraction } from './Certification';
import { DiveFacts } from './CertificationLimitsChecker';

export class DiveFactsFactory {
    /**
     * @param profile calculated profile merged by BuhlmannAlgorithm (mergeFlat keeps user segments intact)
     * @param userSegmentsCount number of user-defined segments at the start of the profile
     * @param ceilings ceilings of the calculated profile
     * @param options options the profile was calculated with
     */
    public static fromProfile(profile: Segment[], userSegmentsCount: number, ceilings: Ceiling[], options: Options): DiveFacts {
        const userSegments = profile.slice(0, userSegmentsCount);
        const generated = profile.slice(userSegmentsCount);
        const maxDepth = profile.reduce((max, s) => Math.max(max, s.endDepth), 0);
        const isDeco = Ceiling.isDecoDive(ceilings);
        const bottomGases = DiveFactsFactory.distinctGases(userSegments, []);
        const decoGases = DiveFactsFactory.distinctGases(generated, bottomGases);
        const decoTime = isDeco ? DiveFactsFactory.decoTime(generated, maxDepth, options) : 0;
        return { maxDepth, isDeco, decoTime, bottomGases, decoGases };
    }

    private static distinctGases(segments: Segment[], excluded: GasFraction[]): GasFraction[] {
        const result: GasFraction[] = [];
        const same = (a: GasFraction, b: GasFraction): boolean => a.fO2 === b.fO2 && a.fHe === b.fHe;
        segments.forEach(s => {
            const gas = { fO2: s.gas.fO2, fHe: s.gas.fHe };
            if (!excluded.some(e => same(e, gas)) && !result.some(r => same(r, gas))) {
                result.push(gas);
            }
        });
        return result;
    }

    /** Spec §5.2: flat generated stops, minus the safety stop part of the trailing stops at lastStopDepth. */
    private static decoTime(generated: Segment[], maxDepth: number, options: Options): number {
        const isStop = (s: Segment): boolean => s.startDepth === s.endDepth && s.endDepth > 0;
        let total = generated.filter(isStop).reduce((sum, s) => sum + s.duration, 0);
        const depthConverter = new DepthConverterFactory(options).create();
        const levels = new DepthLevels(depthConverter, options);

        if (levels.addSafetyStop(options.lastStopDepth, maxDepth)) {
            total -= Math.min(DiveFactsFactory.trailingStopsAtLastStop(generated, options), Time.safetyStopDuration);
        }

        return total;
    }

    private static trailingStopsAtLastStop(generated: Segment[], options: Options): number {
        let trailing = 0;
        for (let index = generated.length - 1; index >= 0; index--) {
            const segment = generated[index];
            const atLastStop = segment.startDepth === segment.endDepth && segment.endDepth === options.lastStopDepth;
            if (atLastStop) {
                trailing += segment.duration;
            } else if (trailing > 0) {
                break;
            }
        }
        return trailing;
    }
}
