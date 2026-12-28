import { UddfUnits } from './uddf.units';

describe('UddfUnits', () => {
    it('converts 2 bar to 200000 Pa', () => {
        expect(UddfUnits.barToPascal(2)).toBe(200000);
    });

    it('converts 200000 Pa to 2 bar', () => {
        expect(UddfUnits.pascalToBar(200000)).toBe(2);
    });

    it('converts 15 L to 0.015 m3', () => {
        expect(UddfUnits.litersToCubicMeters(15)).toBeCloseTo(0.015, 10);
    });

    it('converts 0.015 m3 to 15 L', () => {
        expect(UddfUnits.cubicMetersToLiters(0.015)).toBeCloseTo(15, 10);
    });

    it('converts 20 L/min to m3/s', () => {
        expect(UddfUnits.litersPerMinuteToCubicMetersPerSecond(20)).toBeCloseTo(20 / 60000, 12);
    });

    it('converts m3/s to 20 L/min', () => {
        expect(UddfUnits.cubicMetersPerSecondToLitersPerMinute(20 / 60000)).toBeCloseTo(20, 10);
    });

    describe('normalizeFraction', () => {
        it('treats value above 1 as percentage', () => {
            expect(UddfUnits.normalizeFraction(32)).toEqual({ fraction: 0.32, wasPercent: true });
        });

        it('keeps fraction', () => {
            expect(UddfUnits.normalizeFraction(0.32)).toEqual({ fraction: 0.32, wasPercent: false });
        });
    });

    describe('mixId', () => {
        it('builds trimix id', () => {
            expect(UddfUnits.mixId(0.18, 0.45)).toBe('mix-18-45');
        });

        it('keeps whole percent including decimals', () => {
            expect(UddfUnits.mixId(0.209, 0)).toBe('mix-20.9-0');
        });

        it('distinguishes gases differing by less than one percent', () => {
            expect(UddfUnits.mixId(0.32, 0)).not.toBe(UddfUnits.mixId(0.325, 0));
            expect(UddfUnits.mixId(0.18, 0.45)).not.toBe(UddfUnits.mixId(0.18, 0.451));
        });
    });
});
