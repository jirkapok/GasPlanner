import { describe, expect, it } from 'vitest';
import { Gradients, StandardGradients } from './standard-gradients';

describe('StandardGradients', () => {
    const sut = StandardGradients;

    it('returns 100% gf for unknown name', () => {
        const found = sut.get('unknown');
        expect(found).toEqual(new Gradients(1, 1));
    });

    it('returns expected gf for known label', () => {
        const found = sut.get(sut.highName);
        expect(found).toEqual(new Gradients(0.3, 0.75));
    });

    it('returns expected label for known gf', () => {
        const found = sut.labelFor(0.3, 0.75);
        expect(found).toEqual('gradients.high');
    });

    it('return empty label for custom gf', () => {
        const found = sut.labelFor(0.5, 0.5);
        expect(found).toEqual('');
    });
});
