import { computed } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CnsLimits, Options, ReserveStrategy, Salinity, Tank } from 'scuba-physics';
import { OptionsService } from './options.service';
import { UnitConversion } from './UnitConversion';
import { DiverOptions } from './models';
import { ReloadDispatcher } from './reloadDispatcher';

describe('Options Service', () => {
    let service: OptionsService;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                OptionsService, UnitConversion,
                ReloadDispatcher
            ]
        });
        service = TestBed.inject(OptionsService);
    });

    describe('Metric', () => {
        beforeEach(() => {
            service.ascentSpeed6m = 11;
            service.gasSwitchDuration = 5;
        });

        describe('Use recreational', () => {
            beforeEach(() => {
                service.useRecreational();
            });

            it('Applies recre values', () => {
                expect(service.ascentSpeed6m).toBe(9);
            });

            it('Applies common recre values', () => {
                expect(service.gasSwitchDuration).toBe(2);
            });
        });

        describe('Use recommended', () => {
            beforeEach(() => {
                service.useRecommended();
            });

            it('Applies recommended values', () => {
                expect(service.ascentSpeed6m).toBe(3);
            });

            it('Applies common recommended values', () => {
                expect(service.gasSwitchDuration).toBe(2);
            });
        });
    });

    describe('Imperial', () => {
        beforeEach(() => {
            service.ascentSpeed6m = 11;
            service.gasSwitchDuration = 5;
            const units = TestBed.inject(UnitConversion);
            units.imperialUnits = true;
        });

        describe('Use recreational defaults', () => {
            beforeEach(() => {
                service.useRecreational();
            });

            it('Applies recre imperial values', () => {
                expect(service.ascentSpeed6m).toBeCloseTo(30, 3);
            });

            it('Applies common recre imperial values', () => {
                expect(service.gasSwitchDuration).toBe(2);
            });
        });

        describe('Use recommended defaults', () => {
            beforeEach(() => {
                service.useRecommended();
            });

            it('Applies recommended imperial values', () => {
                expect(service.ascentSpeed6m).toBeCloseTo(10, 3);
            });

            it('Applies common recommended imperial values', () => {
                expect(service.gasSwitchDuration).toBe(2);
            });
        });

        describe('Converts values', () => {
            let options: Options;

            beforeEach(() => {
                options = service.getOptions();
            });

            it('Altitude bound to imperial', () => {
                options.maxEND = 30;
                expect(service.maxEND).toBeCloseTo(98.425197, 6);
            });

            it('Last stop depth bound to imperial', () => {
                service.lastStopDepth = 10;
                expect(options.lastStopDepth).toBeCloseTo(3.048, 6);
            });

            it('Descent speed bound to imperial', () => {
                service.descentSpeed = 10;
                expect(options.descentSpeed).toBeCloseTo(3.048, 6);
            });

            it('Ascent speed to 50% bound to imperial', () => {
                service.ascentSpeed50perc = 10;
                expect(options.ascentSpeed50perc).toBeCloseTo(3.048, 6);
            });

            it('Ascent speed 50% to 6 m bound to imperial', () => {
                service.ascentSpeed50percTo6m = 10;
                expect(options.ascentSpeed50percTo6m).toBeCloseTo(3.048, 6);
            });

            it('Ascent speed from 6 m bound to imperial', () => {
                service.ascentSpeed6m = 10;
                expect(options.ascentSpeed6m).toBeCloseTo(3.048, 6);
            });

            it('Allows set speed 1 ft/min', () => {
                service.descentSpeed = 1;
                expect(options.descentSpeed).toBeCloseTo(0.3048, 6);
            });
        });
    });



    describe('CNS limits', () => {
        it('Uses NOAA by default', () => {
            expect(service.getOptions().cnsLimits).toEqual(CnsLimits.noaa);
            expect(service.cnsLimitsKey).toEqual(service.cnsNoaaName);
        });

        it('Use revised 2025 applies to options', () => {
            service.useCnsRevised2025();
            expect(service.getOptions().cnsLimits).toEqual(CnsLimits.revised2025);
            expect(service.cnsLimitsKey).toEqual(service.cnsRevisedName);
        });

        it('Use NOAA applies to options', () => {
            service.useCnsRevised2025();
            service.useCnsNoaa();
            expect(service.getOptions().cnsLimits).toEqual(CnsLimits.noaa);
            expect(service.cnsLimitsKey).toEqual(service.cnsNoaaName);
        });
    });

    describe('Reserve strategy', () => {
        it('Uses all usable by default', () => {
            expect(service.reserveStrategy).toEqual(ReserveStrategy.all);
        });

        it('Applies to options', () => {
            service.reserveStrategy = ReserveStrategy.third;
            expect(service.getOptions().reserveStrategy).toEqual(ReserveStrategy.third);
            expect(service.reserveStrategy).toEqual(ReserveStrategy.third);
        });

        it('Uses translation key of the strategy', () => {
            expect(service.reserveStrategyKey).toEqual('diveOptions.allUsable');
            service.reserveStrategy = ReserveStrategy.half;
            expect(service.reserveStrategyKey).toEqual('diveOptions.halfUsable');
            service.reserveStrategy = ReserveStrategy.third;
            expect(service.reserveStrategyKey).toEqual('diveOptions.thirdUsable');
        });

        it('Needs return only when not all usable', () => {
            expect(service.needsReturn).toBe(false);
            service.reserveStrategy = ReserveStrategy.half;
            expect(service.needsReturn).toBe(true);
        });
    });

    describe('Diver', () => {
        it('Max ppO2 updates diver ppO2', () => {
            const options = service.getOptions();
            const diver = service.diverOptions;
            options.maxPpO2 = 1.0;
            expect(diver.maxPpO2).toBeCloseTo(1.0, 6);
        });

        it('Max deco ppO2 updates diver deco ppO2', () => {
            const options = service.getOptions();
            const diver = service.diverOptions;
            options.maxDecoPpO2 = 1.1;
            expect(diver.maxDecoPpO2).toBeCloseTo(1.1, 6);
        });

        it('Max ppO2 updates options ppO2', () => {
            const options = service.getOptions();
            service.diverOptions.maxPpO2 = 1.2;
            expect(options.maxPpO2).toBeCloseTo(1.2, 6);
        });

        it('Max deco ppO2 updates options deco ppO2', () => {
            const options = service.getOptions();
            service.diverOptions.maxDecoPpO2 = 1.3;
            expect(options.maxDecoPpO2).toBeCloseTo(1.3, 6);
        });

        it('RMV applies to diver', () => {
            service.diverOptions.rmv = 18;
            expect(service.getDiver().rmv).toBe(18);
        });

        it('Apply diver updates ppO2 limits', () => {
            const diver = new DiverOptions();
            diver.maxPpO2 = 1.22;
            diver.maxDecoPpO2 = 1.45;
            service.applyDiver(diver);
            expect(service.maxPpO2).toBe(1.22);
            expect(service.maxDecoPpO2).toBe(1.45);
        });
    });

    describe('Toxicity', () => {
        it('renews toxicity after max ppO2 changed by diver options', () => {
            const tank = new Tank(12, 200, 50);
            const first = service.toxicity;
            const modBefore = first.modForGas(tank);
            service.diverOptions.maxPpO2 = 1.2;
            expect(service.toxicity).not.toBe(first);
            expect(service.toxicity.modForGas(tank)).toBeLessThan(modBefore);
        });

        it('keeps toxicity without change', () => {
            expect(service.toxicity).toBe(service.toxicity);
        });

        it('renews toxicity after salinity changed', () => {
            const first = service.toxicity;
            service.salinity = Salinity.brackish;
            expect(service.toxicity).not.toBe(first);
        });
    });

    describe('Air breaks', () => {
        it('refreshes readers after oxygen duration changed', () => {
            const oxygenDuration = computed(() => service.airBreaks.oxygenDuration);
            expect(oxygenDuration()).toBe(20);

            service.airBreakOxygenDuration = 12;

            expect(oxygenDuration()).toBe(12);
        });

        it('refreshes readers after bottom gas duration changed', () => {
            const bottomGasDuration = computed(() => service.airBreaks.bottomGasDuration);
            expect(bottomGasDuration()).toBe(5);

            service.airBreakBottomGasDuration = 6;

            expect(bottomGasDuration()).toBe(6);
        });
    });
});
