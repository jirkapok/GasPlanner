import { Salinity } from '../physics/pressure-converter';
import { Options, SafetyStop } from './Options';
import { OptionExtensions } from './Options.testing';
import { CnsLimits } from '../calculators/cnsCalculator';
import { ReserveStrategy } from '../consumption/reserveStrategy';

describe('Options', () => {
    describe('LoadFrom', () => {
        it('applies 0 m altitude', () => {
            const sut = OptionExtensions.createOptions(1,1,1,1,Salinity.fresh);
            sut.altitude = 500;
            const modified = OptionExtensions.createOptions(1,1,1,1,Salinity.fresh);
            modified.altitude = 0;
            sut.loadFrom(modified);
            expect(sut).toEqual(modified);
        });

        it('applies all properties', () => {
            const sut = OptionExtensions.createOptions(0.3, 0.7, 1.1, 1.5, Salinity.salt);
            sut.altitude = 500;
            sut.ascentSpeed50perc = 4;
            sut.ascentSpeed50percTo6m = 5;
            sut.ascentSpeed6m = 7;
            sut.decoStopDistance = 5;
            sut.descentSpeed = 11;
            sut.gasSwitchDuration = 3;
            sut.lastStopDepth = 11;
            sut.maxEND = 31;
            sut.minimumAutoStopDepth = 12;
            sut.oxygenNarcotic = false;
            sut.problemSolvingDuration = 3;
            sut.roundStopsToMinutes = true;
            sut.safetyStop = SafetyStop.never;

            const modified = OptionExtensions.createOptions(1,1,1,1,Salinity.fresh);
            modified.loadFrom(sut);
            expect(sut).toEqual(modified);
        });

        it('applies CNS limits', () => {
            const source = new Options();
            source.cnsLimits = CnsLimits.revised2025;
            const target = new Options();
            target.loadFrom(source);
            expect(target.cnsLimits).toEqual(CnsLimits.revised2025);
        });

        it('keeps NOAA CNS limits when source has none', () => {
            const source = new Options();
            delete (source as Partial<Options>).cnsLimits;
            const target = new Options();
            target.loadFrom(source);
            expect(target.cnsLimits).toEqual(CnsLimits.noaa);
        });

        it('uses NOAA CNS limits by default', () => {
            expect(new Options().cnsLimits).toEqual(CnsLimits.noaa);
        });

        it('uses all usable reserve strategy by default', () => {
            expect(new Options().reserveStrategy).toEqual(ReserveStrategy.all);
        });

        it('applies reserve strategy', () => {
            const source = new Options();
            source.reserveStrategy = ReserveStrategy.third;
            const target = new Options();
            target.loadFrom(source);
            expect(target.reserveStrategy).toEqual(ReserveStrategy.third);
        });

        it('unknown reserve strategy loads as all usable', () => {
            const source = new Options();
            source.reserveStrategy = 7 as ReserveStrategy;
            const target = new Options();
            target.reserveStrategy = ReserveStrategy.half;
            target.loadFrom(source);
            expect(target.reserveStrategy).toEqual(ReserveStrategy.all);
        });
    });
});
