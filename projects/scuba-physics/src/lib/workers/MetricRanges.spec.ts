import * as publicApi from '../../public-api';
import { MetricRanges } from './MetricRanges';

describe('MetricRanges', () => {
    const ranges = new MetricRanges();

    // label helpers are not part of the physics library
    it('label helpers are internal', () => {
        expect(Object.keys(publicApi)).not.toContain('toLabel');
        expect(Object.keys(publicApi)).not.toContain('perMinute');
    });

    it('diver rmv label', () => {
        expect(ranges.diverRmvLabel).toBe('5 - 90 l/min');
    });

    it('depth', () => {
        expect(ranges.depth).toEqual([0, 350]);
    });

    it('tank size', () => {
        expect(ranges.tankSize).toEqual([1, 50]);
    });

    it('rmv', () => {
        expect(ranges.diverRmv).toEqual([5, 90]);
    });

    it('labels in metric units', () => {
        expect(ranges.depthLabel).toBe('0 - 350 m');
    });
});
