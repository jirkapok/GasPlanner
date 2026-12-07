import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { Diver, Options, ReserveStrategy } from 'scuba-physics';
import { DepthsService } from './depths.service';
import { OptionsService } from './options.service';
import { SettingsNormalizationService } from './settings-normalization.service';
import { TanksService } from './tanks.service';
import { UnitConversion } from './UnitConversion';
import { DiverOptions } from './models';
import { DiveSchedules } from './dive.schedules';
import { ViewStates } from './viewStates';
import { ReloadDispatcher } from './reloadDispatcher';
import { ApplicationSettingsService } from './ApplicationSettings';
import { provideTestTranslate } from '../../testing/translate-testing.helpers';

describe('SettingsNormalizationService', () => {
    let service: SettingsNormalizationService;
    let diver: Diver;
    let diverOptions: DiverOptions;
    let optionsService: OptionsService;
    let depths: DepthsService;
    let tankService: TanksService;

    const applySut = (options: OptionsService) => {
        options.applyDiver(diverOptions);
        service.apply();
    };

    beforeEach(() => {
        TestBed.configureTestingModule({
            declarations: [],
            providers: [
                provideTestTranslate(),
                RouterTestingModule, UnitConversion,
                SettingsNormalizationService, ReloadDispatcher,
                ViewStates, DiveSchedules,
                ApplicationSettingsService
            ],
            imports: [RouterTestingModule.withRoutes([])]
        });

        service = TestBed.inject(SettingsNormalizationService);
        diver = new Diver();
        diverOptions = new DiverOptions(new Options(), diver);
        const schedules = TestBed.inject(DiveSchedules);
        const firstDive = schedules.dives[0];
        optionsService = firstDive.optionsService;
        depths = firstDive.depths;
        tankService = firstDive.tanksService;
    });

    describe('Rebreather', () => {
        it('Injection ratio is normalized', () => {
            optionsService.injectionRatio = 50;
            service.apply();
            expect(optionsService.injectionRatio).toBe(20);
        });

        it('Metabolic O2 is normalized', () => {
            optionsService.metabolicO2 = 10;
            service.apply();
            expect(optionsService.metabolicO2).toBe(4);
        });

        it('Target ppO2 is normalized', () => {
            optionsService.setpoint = 2;
            service.apply();
            expect(optionsService.setpoint).toBe(1.6);
        });

        it('Oxygen flow is normalized', () => {
            optionsService.o2Flow = 0.1;
            service.apply();
            expect(optionsService.o2Flow).toBe(0.3);
        });

        it('eCCR setpoints are normalized', () => {
            optionsService.descentSetpoint = 0.1;
            optionsService.bottomSetpoint = 2;
            optionsService.decoSetpoint = 1.666;
            service.apply();
            expect(optionsService.descentSetpoint).toBe(0.4);
            expect(optionsService.bottomSetpoint).toBe(1.6);
            expect(optionsService.decoSetpoint).toBe(1.6);
        });

        it('eCCR switch depth is normalized', () => {
            optionsService.setpointSwitchDepth = 40;
            service.apply();
            expect(optionsService.setpointSwitchDepth).toBe(30);
        });

        it('Loop volume is normalized', () => {
            optionsService.loopVolume = 50;
            service.apply();
            expect(optionsService.loopVolume).toBe(10);
        });

        describe('Imperial units', () => {
            beforeEach(() => {
                TestBed.inject(UnitConversion).imperialUnits = true;
            });

            it('Oxygen flow is normalized', () => {
                optionsService.o2Flow = 1;
                service.apply();
                expect(optionsService.o2Flow).toBeCloseTo(0.106, 6);
            });

            it('eCCR switch depth in feet is normalized', () => {
                optionsService.setpointSwitchDepth = 5;
                service.apply();
                expect(optionsService.setpointSwitchDepth).toBeCloseTo(10, 6);
            });

            it('Loop volume is normalized', () => {
                optionsService.loopVolume = 0.01;
                service.apply();
                expect(optionsService.loopVolume).toBeCloseTo(0.07, 6);
            });
        });
    });

    describe('Diver', () => {
        it('RMV is normalized', () => {
            diverOptions.rmv = 100;
            applySut(optionsService);
            expect(optionsService.diverOptions.rmv).toBe(90);
        });

        it('Stress RMV is normalized', () => {
            diverOptions.stressRmv = 110;
            applySut(optionsService);
            expect(optionsService.diverOptions.stressRmv).toBe(90);
        });
    });

    describe('Application settings', () => {
        let appSettings: ApplicationSettingsService;

        beforeEach(() => {
            appSettings = TestBed.inject(ApplicationSettingsService);
        });

        it('Gas density is normalized', () => {
            appSettings.maxGasDensity = 12;
            service.apply();
            expect(appSettings.maxGasDensity).toBe(10);
        });

        it('Primary tank reserve is normalized', () => {
            appSettings.primaryTankReserve = 400;
            service.apply();
            expect(appSettings.primaryTankReserve).toBe(350);
        });

        it('Stage tank reserve is normalized', () => {
            appSettings.stageTankReserve = 390;
            service.apply();
            expect(appSettings.stageTankReserve).toBe(350);
        });

        it('Unknown reserve strategy is normalized to all usable', () => {
            appSettings.reserveStrategy = 7 as ReserveStrategy;
            service.apply();
            expect(appSettings.reserveStrategy).toBe(ReserveStrategy.all);
        });
    });

    describe('Imperial units', () => {
        let options: Options;

        beforeEach(() => {
            optionsService.altitude = 100;
            optionsService.diverOptions.rmv = 19.837563;
            const units = TestBed.inject(UnitConversion);
            units.imperialUnits = true;
            service.apply();
            options = optionsService.getOptions();
        });

        it('Updates depth level options to 10 feet', () => {
            expect(options.decoStopDistance).toBeCloseTo(3.048, 4);
            expect(options.minimumAutoStopDepth).toBeCloseTo(10.0584, 4);
            expect(options.lastStopDepth).toBeCloseTo(3.048, 4);
        });

        it('Updates diver rounded rmv', () => {
            const units = TestBed.inject(UnitConversion);
            const rmv = units.fromLiter(optionsService.diverOptions.rmv);
            expect(rmv).toBeCloseTo(0.70060, 5);
        });

        it('Rounds options feet', () => {
            expect(options.maxEND).toBeCloseTo(29.8704, 4);
            expect(options.altitude).toBeCloseTo(99.9744, 4);
            expect(options.ascentSpeed50perc).toBeCloseTo(9.144, 4);
            expect(options.ascentSpeed50percTo6m).toBeCloseTo(3.048, 4);
            expect(options.ascentSpeed6m).toBeCloseTo(3.048, 4);
            expect(options.descentSpeed).toBeCloseTo(17.9832, 4);
        });

        it('Rounds segments to feet', () => {
            const segment = depths.segments[1];
            // 30 m flat segment rounded to 98 feet
            expect(segment.startDepth).toBeCloseTo(29.8704, 4);
            expect(segment.endDepth).toBeCloseTo(29.8704, 4);
        });

        it('Rounds tank properties', () => {
            const bound = tankService.firstTank;
            expect(bound.startPressure).toBeCloseTo(2901, 6);
            expect(bound.size).toBeCloseTo(125.7, 3);
        });

        it('Sets working pressure', () => {
            // tank was created before switch to imperial,
            // so it still has valid working pressure even it wasn't used in metric
            const workingPressure = tankService.firstTank.workingPressure;
            expect(workingPressure).toBeCloseTo(3442, 6);
        });

        it('Preserves current working pressure', () => {
            // when loading from url
            tankService.firstTank.workingPressure = 2000;
            service.apply();
            const workingPressure = tankService.firstTank.workingPressure;
            expect(workingPressure).toBeCloseTo(2000, 6);
        });
    });

    describe('Metric units', () => {
        let options: Options;

        beforeEach(() => {
            optionsService.altitude = 100;
            diver.rmv = 19.837563;
            applySut(optionsService);
            const units = TestBed.inject(UnitConversion);
            units.imperialUnits = true;
            applySut(optionsService);
            units.imperialUnits = false;
            applySut(optionsService);
            options = optionsService.getOptions();
        });

        it('Updates depth level options to 3 m', () => {
            expect(options.decoStopDistance).toBe(3);
            expect(options.minimumAutoStopDepth).toBe(10);
            expect(options.lastStopDepth).toBe(3);
        });

        it('Updates diver rounded rmv liters', () => {
            expect(optionsService.diverOptions.rmv).toBeCloseTo(19.84000, 5);
        });

        it('Rounds options meters using recreational values', () => {
            expect(options.maxEND).toBe(30);
            expect(options.altitude).toBe(100);
            expect(options.ascentSpeed50perc).toBe(9);
            expect(options.ascentSpeed50percTo6m).toBe(3);
            expect(options.ascentSpeed6m).toBe(3);
            expect(options.descentSpeed).toBe(18);
        });

        it('Rounds segments to meters', () => {
            const segment = depths.segments[1];
            expect(segment.startDepth).toBe(30);
            expect(segment.endDepth).toBe(30);
        });

        it('Rounds tank properties without change', () => {
            const tank = tankService.firstTank.tank;
            expect(tank.startPressure).toBe(200);
            expect(tank.size).toBe(15);
        });

        it('Sets working pressure without affecting size', () => {
            // tank was created before switch to imperial,
            // so it still has valid working pressure even it wasn't used in metric
            const workingPressure = tankService.firstTank.workingPressure;
            expect(workingPressure).toBeCloseTo(0, 6);
        });
    });
});
