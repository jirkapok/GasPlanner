import { ProfileClassifier } from './profile.classifier';
import { UddfWaypoint } from './uddf.model';

describe('ProfileClassifier', () => {
    const regular = (count: number, interval: number): UddfWaypoint[] =>
        Array.from({ length: count }, (_, i) => ({ depth: i === 0 || i === count - 1 ? 0 : 10, divetime: i * interval }));

    // irregular intervals 1, 2, 3, ... seconds
    const irregular = (count: number): UddfWaypoint[] =>
        Array.from({ length: count }, (_, i) => ({ depth: 10, divetime: (i * (i + 1)) / 2 }));

    const plan: UddfWaypoint[] = [
        { depth: 0, divetime: 0 },
        { depth: 30, divetime: 120 },
        { depth: 30, divetime: 1320 },
        { depth: 21, divetime: 1374 },
        { depth: 6, divetime: 1500 },
        { depth: 6, divetime: 1800 },
        { depth: 3, divetime: 1860 },
        { depth: 0, divetime: 1900 }
    ];

    it('more than 100 waypoints is log', () => {
        expect(ProfileClassifier.classify(irregular(101))).toEqual({ kind: 'log', reason: 'waypoints' });
    });

    it('100 irregular waypoints is plan', () => {
        expect(ProfileClassifier.classify(irregular(100)).kind).toBe('plan');
    });

    it('fixed 10 s sampling is log', () => {
        expect(ProfileClassifier.classify(regular(20, 10))).toEqual({ kind: 'log', reason: 'fixedRate' });
    });

    it('fixed 120 s interval is plan', () => {
        expect(ProfileClassifier.classify(regular(20, 120)).kind).toBe('plan');
    });

    it('measured data is log', () => {
        const waypoints = plan.map(w => ({ ...w }));
        waypoints[2].measured = true;
        expect(ProfileClassifier.classify(waypoints)).toEqual({ kind: 'log', reason: 'measuredData' });
    });

    it('typical plan is plan', () => {
        expect(ProfileClassifier.classify(plan)).toEqual({ kind: 'plan', reason: '' });
    });

    it('divecomputer generator alone does not make plan a log', () => {
        expect(ProfileClassifier.classify(plan, 'divecomputer').kind).toBe('plan');
    });

    it('divecomputer generator tips borderline fixed rate', () => {
        // 4 of 10 intervals are 10 s: 40 % fixed rate
        const times = [0, 10, 20, 30, 40, 75, 130, 200, 290, 400, 530];
        const waypoints = times.map((t, i) => ({ depth: i === 0 || i === times.length - 1 ? 0 : 10, divetime: t }));
        expect(ProfileClassifier.classify(waypoints).kind).toBe('plan');
        expect(ProfileClassifier.classify(waypoints, 'divecomputer').kind).toBe('log');
    });
});
