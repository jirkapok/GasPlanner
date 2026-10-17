import { UddfWaypoint } from './uddf.model';

export type ProfileKind = 'plan' | 'log';

export interface ProfileClassification {
    kind: ProfileKind;
    /** '' for plan, otherwise 'waypoints' | 'fixedRate' | 'measuredData' */
    reason: string;
}

/** Decides, if waypoints look like a plan or like a dive computer recording. */
export class ProfileClassifier {
    public static readonly maxPlanWaypoints = 100;
    /** in seconds */
    public static readonly maxSampleInterval = 60;
    public static readonly fixedRateShare = 0.5;
    public static readonly diveComputerFixedRateShare = 0.3;

    public static classify(waypoints: UddfWaypoint[], generatorType?: string): ProfileClassification {
        if (waypoints.length > ProfileClassifier.maxPlanWaypoints) {
            return { kind: 'log', reason: 'waypoints' };
        }

        if (waypoints.some(w => w.measured)) {
            return { kind: 'log', reason: 'measuredData' };
        }

        const threshold = generatorType === 'divecomputer' ?
            ProfileClassifier.diveComputerFixedRateShare : ProfileClassifier.fixedRateShare;
        if (ProfileClassifier.fixedRateRatio(waypoints) > threshold) {
            return { kind: 'log', reason: 'fixedRate' };
        }

        return { kind: 'plan', reason: '' };
    }

    /** Share of intervals equal to the most frequent interval not longer than maxSampleInterval. */
    private static fixedRateRatio(waypoints: UddfWaypoint[]): number {
        const intervalsCount = waypoints.length - 1;
        if (intervalsCount < 2) {
            return 0;
        }

        const counts = new Map<number, number>();
        for (let index = 1; index < waypoints.length; index++) {
            const interval = Math.round(waypoints[index].divetime - waypoints[index - 1].divetime);
            if (interval > 0 && interval <= ProfileClassifier.maxSampleInterval) {
                counts.set(interval, (counts.get(interval) ?? 0) + 1);
            }
        }

        const mostFrequent = Math.max(0, ...counts.values());
        return mostFrequent / intervalsCount;
    }
}
