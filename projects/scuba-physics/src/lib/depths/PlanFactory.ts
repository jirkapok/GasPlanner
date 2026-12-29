import { Tank, Tanks } from '../consumption/Tanks';
import { Options } from '../algorithm/Options';
import { Time } from '../physics/Time';
import { Precision } from '../common/precision';
import { Segment, Segments } from './Segments';
import { BuhlmannAlgorithm } from '../algorithm/BuhlmannAlgorithm';
import { AlgorithmParams, RestingParameters } from '../algorithm/BuhlmannAlgorithmParameters';
import { BailoutBreathing, BreathingModel } from '../ccr/BreathingModel';
import { DepthConverterFactory } from '../physics/depth-converter';

/** Creates skeleton for dive profile */
export class PlanFactory {

    /**
     * Generates descent and swim segments for one level profile and returns newly created segments.
     * Returns always two segments.
     * If there isn't enough time for swim at target depth, the second segment duration is zero seconds.
     *
     * @param targetDepth in meters
     * @param duration in minutes
     * @param tank to be assigned to the segments
     * @param options Ascent/descent speeds
     */
    public static createPlan(targetDepth: number, duration: number, tank: Tank, options: Options): Segments {
        const segments = new Segments();
        const descentDuration = PlanFactory.descentDuration(targetDepth, options);
        segments.add(targetDepth, tank, descentDuration);
        let bottomTime = Time.toSeconds(duration) - descentDuration;
        // not enough time to descent
        bottomTime = bottomTime < 0 ? 0 : bottomTime;
        segments.addFlat(tank, bottomTime);
        return segments;
    }

    /** Calculates duration in seconds for descent from surface to target depth (meters) based on descent speed */
    public static descentDuration(targetDepth: number, options: Options): number {
        return PlanFactory.travelDuration(targetDepth, options.descentSpeed);
    }

    /**
     * Calculates duration in seconds needed to change depth
     *
     * @param depthDelta in meters
     * @param speed in meters/min
     */
    public static travelDuration(depthDelta: number, speed: number): number {
        // to avoid precise numbers lik 1.6666 minutes when using speed 18 meters/min
        let estimate = depthDelta / speed;
        // loosing precision +-6 seconds acceptable rounding
        estimate = Precision.ceil(estimate, 1);
        estimate = Time.toSeconds(estimate);
        return Precision.ceil(estimate);
    }

    /**
     * Custom rock bottom time is valid only if it is within the dive.
     * @param plan Segments of the dive.
     * @param rockBottomTime Seconds since start of the dive.
     */
    public static isValidRockBottomTime(plan: Segment[], rockBottomTime: number): boolean {
        return rockBottomTime > 0 && rockBottomTime <= Segments.duration(plan);
    }

    /**
     * Gets moment, when the emergency ascent starts in seconds since start of the dive.
     * @param plan Segments of the dive.
     * @param rockBottomTime Optional custom rock bottom time in seconds since start of the dive.
     * If not valid, end of the deepest part of the dive is used.
     */
    public static rockBottomStart(plan: Segment[], rockBottomTime?: number): number {
        const issuePart = PlanFactory.issuePart(plan, rockBottomTime);
        return Segments.duration(issuePart);
    }

    /**
     * Calculates ascent from the deepest part of the dive (or custom rock bottom time), in case of problem.
     * @param breathing Breathing model of the dive, used till the end of the deepest point (or the custom rock bottom time).
     * Everything after it (problem solving, user defined and calculated ascent) is breathed as open circuit from the tanks (bailout).
     * @param surfaceInterval Optional surface interval, resting from previous dive.
     * @param rockBottomTime Optional custom moment in seconds since start of the dive, when the problem happens.
     * If not valid, end of the deepest part of the dive is used.
     */
    public static emergencyAscent(originalPlan: Segment[], options: Options, tanks: Tank[],
        breathing: BreathingModel, surfaceInterval?: RestingParameters, rockBottomTime?: number): Segment[] {
        const emergencySegments = PlanFactory.issuePart(originalPlan, rockBottomTime);
        const issueSegmentIndex = emergencySegments.length;
        const issueDepth = emergencySegments[emergencySegments.length - 1]?.endDepth ?? 0;

        // 1. add after the deepest part the solving segment - because it may affect the calculated decompression
        PlanFactory.addSolvingSegment(emergencySegments, options.problemSolvingDuration);

        // 2. add any non deepest segments with tank (i.e. user defined segments)
        // - this covers overhead environment, where we need to follow user defined ascent
        // - in case the issue happens inside a segment, its rest is followed from the interpolated depth
        const afterIssue = PlanFactory.afterIssuePart(originalPlan, issueSegmentIndex, rockBottomTime);
        PlanFactory.addUserDefinedAscent(emergencySegments, afterIssue, issueDepth);

        // 3. calculate real ascent and return all segments after the deepest part
        const emergencyPlan = Segments.fromCollection(emergencySegments);
        const gases = Tanks.toGases(tanks);
        const algorithm = new BuhlmannAlgorithm();
        const bailout = PlanFactory.bailoutBreathing(options, breathing);
        // the diver bails out at the end of the deepest point
        const parameters = AlgorithmParams.forMultilevelDive(emergencyPlan, gases, options, bailout, surfaceInterval, issueSegmentIndex);
        const calculatedProfile = algorithm.decompression(parameters);
        const emergencyProfile = calculatedProfile.segments;
        const ascent = emergencyProfile.slice(issueSegmentIndex, emergencyProfile.length);
        return ascent;
    }

    private static issuePart(plan: Segment[], rockBottomTime?: number): Segment[] {
        const profile = Segments.fromCollection(plan);

        if (rockBottomTime !== undefined && PlanFactory.isValidRockBottomTime(plan, rockBottomTime)) {
            return profile.partUntil(rockBottomTime);
        }

        return profile.deepestPart();
    }

    private static afterIssuePart(plan: Segment[], issueSegmentIndex: number, rockBottomTime?: number): Segment[] {
        if (rockBottomTime !== undefined && PlanFactory.isValidRockBottomTime(plan, rockBottomTime)) {
            return Segments.fromCollection(plan).partAfter(rockBottomTime);
        }

        // the deepest part is split by segment index, so no segment at its end is lost or duplicated
        return plan.slice(issueSegmentIndex);
    }

    private static bailoutBreathing(options: Options, breathing: BreathingModel): BreathingModel {
        const depthConverter = new DepthConverterFactory(options).create();
        return new BailoutBreathing(breathing, depthConverter);
    }

    // in case of user defined gas switch without stay at depth (in ascent segment),
    // we prolong the duration at depth, but with current gas.
    private static addSolvingSegment(plan: Segment[], problemSolvingDuration: number): void {
        // no depth defined
        if (plan.length === 0) {
            return;
        }

        const solvingDuration = problemSolvingDuration * Time.oneMinute;
        const last = plan[plan.length - 1];
        const ascentDepth = last.endDepth;
        const gasSource = last.tank ?? last.gas;
        const problemSolving = new Segment(ascentDepth, ascentDepth, gasSource, solvingDuration);
        plan.push(problemSolving);
    }

    // add only segments with tank, i.e. user defined
    // Segments going deeper than the issue depth are never followed (diver already ascends), continued stay at the issue depth is skipped.
    private static addUserDefinedAscent(emergencySegments: Segment[], afterIssue: Segment[], issueDepth: number): void {
        for (const userSegment of afterIssue) {
            if(!userSegment.tank) {
                return;
            }

            if (userSegment.endDepth > issueDepth) {
                return;
            }

            if (userSegment.endDepth === issueDepth && userSegment.startDepth === issueDepth) {
                continue;
            }

            emergencySegments.push(userSegment);
        }
    }
}
