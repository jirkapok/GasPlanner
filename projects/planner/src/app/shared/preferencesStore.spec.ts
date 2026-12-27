import { TestBed, inject } from '@angular/core/testing';
import { PreferencesStore } from './preferencesStore';
import { PlannerService } from './planner.service';
import {
    Options, Tank, Salinity, SafetyStop, AirBreakOptions, CircuitType, CnsLimits, RebreatherDefaults, ReserveStrategy, GasLimit
} from 'scuba-physics';
import { AppPreferences } from './serialization.model';
import { OptionExtensions } from './Options.testing';
import { WorkersFactoryCommon } from './serial.workers.factory';
import { OptionsService } from './options.service';
import { TanksService } from './tanks.service';
import { UnitConversion } from './UnitConversion';
import { ViewSwitchService } from './viewSwitchService';
import { DepthsService } from './depths.service';
import { Preferences } from './preferences';
import { SettingsNormalizationService } from './settings-normalization.service';
import { WayPointsService } from './waypoints.service';
import { ViewStates } from './viewStates';
import { SubViewStorage } from './subViewStorage';
import { ReloadDispatcher } from './reloadDispatcher';
import { DiveSchedules } from './dive.schedules';
import { ApplicationSettingsService } from './ApplicationSettings';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { MdbModalService } from 'mdb-angular-ui-kit/modal';
import { LanguageService } from './language.service';
import { provideTestTranslate } from '../../testing/translate-testing.helpers';

describe('PreferencesStore', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(withXhr()),
                provideHttpClientTesting(),
                WorkersFactoryCommon,
                PreferencesStore, PlannerService,
                UnitConversion, ViewSwitchService,
                Preferences, ViewStates, SubViewStorage,
                SettingsNormalizationService,
                WayPointsService, DiveSchedules,
                ReloadDispatcher, ApplicationSettingsService,
                MdbModalService, LanguageService, provideTestTranslate()
            ]
        });

        localStorage.clear();
    });

    it('loads saved disclaimer', inject([PreferencesStore, PlannerService],
        (service: PreferencesStore) => {
            service.disableDisclaimer();
            const enabled = service.disclaimerEnabled();
            expect(enabled).toBeFalsy();
        }));

    describe('Preferences', () => {
        let options: OptionsService;
        let tanksService: TanksService;
        let depthsService: DepthsService;
        let sut: PreferencesStore;

        beforeEach(() => {
            const firstDive = TestBed.inject(DiveSchedules).dives[0];
            sut = TestBed.inject(PreferencesStore);
            options = firstDive.optionsService;
            tanksService = firstDive.tanksService;
            depthsService = firstDive.depths;
        });

        it('Diver values are loaded after save', () => {
            const diver = options.diverOptions;
            diver.rmv = 10;
            diver.stressRmv = 14;
            diver.maxPpO2 = 1.1;
            diver.maxDecoPpO2 = 1.5;
            sut.save();

            diver.rmv = 10;
            diver.stressRmv = 16;
            diver.maxPpO2 = 1.3;
            diver.maxDecoPpO2 = 1.4;
            sut.load();

            const expected = {
                rmv: 10,
                stressRmv: 14,
                maxPpO2: 1.1,
                maxDecoPpO2: 1.5
            };
            expect({
                rmv: diver.rmv,
                stressRmv: diver.stressRmv,
                maxPpO2: diver.maxPpO2,
                maxDecoPpO2: diver.maxDecoPpO2
            }).toEqual(expected);
        });

        it('Options values are loaded after save', inject([ViewSwitchService],
            (viewSwitch: ViewSwitchService) => {
                // not going to test all options, since it is a flat structure
                options.gfLow = 0.3;
                options.descentSpeed = 15;
                viewSwitch.isComplex = true; // otherwise reset of GF.
                sut.save();

                options.gfLow = 0.35;
                options.descentSpeed = 17;
                sut.load();

                const expected = new Options(0.3, 0.85, 1.4, 1.6, Salinity.fresh);
                expected.descentSpeed = 15;
                expected.safetyStop = SafetyStop.auto;
                expect(options.getOptions()).toEqual(expected);
            }));

        it('Tanks are loaded after save', inject(
            [PlannerService, ViewSwitchService],
            (planner: PlannerService, viewSwitch: ViewSwitchService) => {
                // setup needed for consumed calculation
                const oValues = options.getOptions();
                OptionExtensions.applySimpleSpeeds(oValues);
                options.useSafetyOn();
                options.gasSwitchDuration = 1;
                options.problemSolvingDuration = 2;
                depthsService.plannedDepth = 30;
                depthsService.planDuration = 20;

                tanksService.addTank();
                const tanks = tanksService.tanks;
                tanks[0].startPressure = 150;
                tanks[1].o2 = 50;
                viewSwitch.isComplex = true; // otherwise the tank will be removed.
                sut.save();

                tanks[0].startPressure = 130;
                tanks[1].o2 = 32;
                tanks[1].workingPressure = 0;
                sut.load();

                planner.calculate(1); // consumption isn't saved
                const expected1 = new Tank(15, 150, 21);
                expected1.id = 1;
                expected1.consumedVolume = 1601.2190984999997; // precise liters from the consumption worker
                expected1.reserveVolume = 664.3824705;
                const expected2 = new Tank(11.1, 200, 50);
                expected2.id = 2;
                expected2.consumedVolume = 238.7782215;
                expected2.reserveVolume = 388.8923955;
                // JSON serialization prevents order of items in an array
                const expected: Tank[] = [expected1, expected2];
                expect(tanksService.tankData).toEqual(expected);
                expect(tanksService.tanks[0].workingPressureBars).toBeCloseTo(0, 6);
                expect(tanksService.tanks[1].workingPressureBars).toBeCloseTo(0, 6);
            }));

        it('Plan is loaded after save', inject([ViewSwitchService],
            (viewSwitch: ViewSwitchService) => {
                viewSwitch.isComplex = true;
                tanksService.addTank();
                tanksService.addTank();
                depthsService.addSegment();
                const lastSegment = depthsService.levels[2];
                const secondTank = tanksService.tanks[1];
                lastSegment.tank = secondTank;
                sut.save();

                depthsService.removeSegment(lastSegment);
                tanksService.removeTank(secondTank);
                sut.load();

                expect(tanksService.tanks.length).toEqual(3);
                expect(depthsService.segments.length).toEqual(3);
                expect(depthsService.segments[2].tank?.id).toEqual(2);
            }));

        it('Rock bottom time is loaded after save', inject([ViewSwitchService],
            (viewSwitch: ViewSwitchService) => {
                viewSwitch.isComplex = true;
                depthsService.addSegment();
                const customTime = depthsService.rockBottomTimes[2];
                depthsService.rockBottomTime = customTime;
                sut.save();
                depthsService.rockBottomTime = 0;
                sut.load();

                const loaded = TestBed.inject(DiveSchedules).dives[0].depths;
                expect(loaded.rockBottomTime).toEqual(customTime);
            }));

        it('Legacy preferences without rock bottom time load deepest point', inject([ViewSwitchService],
            (viewSwitch: ViewSwitchService) => {
                viewSwitch.isComplex = true;
                depthsService.addSegment();
                depthsService.rockBottomTime = depthsService.rockBottomTimes[2];
                sut.save();
                const stored = JSON.parse(localStorage.getItem('preferences') ?? '{}') as AppPreferences;
                stored.dives.forEach(d => delete d.rockBottomTime);
                localStorage.setItem('preferences', JSON.stringify(stored));
                sut.load();

                const loaded = TestBed.inject(DiveSchedules).dives[0].depths;
                expect(loaded.rockBottomTime).toEqual(0);
            }));

        it('Simple profile is loaded after save and trims tank', () => {
            const optionsResetToSimple = vi.spyOn(options, 'resetToSimple');

            // invalid operations for simple profile simulate wrong data
            tanksService.addTank();
            tanksService.addTank();

            depthsService.addSegment();
            sut.save();

            sut.load();

            expect(tanksService.tanks.length).toEqual(1);
            expect(depthsService.segments.length).toEqual(2);
            expect(optionsResetToSimple).toHaveBeenCalledTimes(1);
        });

        it('Applies imperial units', inject(
            [PreferencesStore, UnitConversion, SettingsNormalizationService],
            (service: PreferencesStore, units: UnitConversion, normalizationService: SettingsNormalizationService) => {
                units.imperialUnits = true;
                options.diverOptions.rmv = 29.998867;
                normalizationService.apply();
                service.save();

                units.imperialUnits = false;
                options.diverOptions.rmv = 19.6;
                normalizationService.apply();
                service.load();

                expect(options.diverOptions.rmv).toBeCloseTo(29.998867, 6);
                expect(tanksService.tanks[0].workingPressureBars).toBeCloseTo(237.317546, 6);
                expect(units.imperialUnits).toBeTruthy();
            }));

        it('Language is loaded after save', inject([LanguageService],
            (language: LanguageService) => {
                language.setLanguage('de');
                sut.save();

                language.setLanguage('en');
                sut.load();

                expect(language.currentCode).toEqual('de');
            }));

        it('Save and Load Defaults - First dive is updated from default', inject(
            [DiveSchedules],
            (schedules: DiveSchedules) => {
                tanksService.firstTank.size = 20;
                depthsService.plannedDepth = 21;

                sut.saveDefault();
                tanksService.firstTank.size = 22;
                depthsService.plannedDepth = 23;

                sut.loadDefault(schedules.selected);

                expect(tanksService.firstTank.size).toBeCloseTo(20, 1);
                expect(depthsService.plannedDepth).toBeCloseTo(21, 1);
            }));

        it('Load Defaults when no default is defined', inject([DiveSchedules],
            (schedules: DiveSchedules) => {
                localStorage.clear();

                sut.ensureDefault();
                tanksService.firstTank.size = 22;
                depthsService.plannedDepth = 23;
                sut.loadDefault(schedules.selected);

                expect(tanksService.firstTank.size).toBeCloseTo(15, 1);
                expect(depthsService.plannedDepth).toBeCloseTo(30, 1);
            }));

        it('AppSettings load defaults', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                localStorage.clear();

                sut.ensureDefault();

                expect(appSettings.maxGasDensity).toBeCloseTo(5.7, 1);
                expect(appSettings.primaryTankReserve).toBeCloseTo(30, 1);
                expect(appSettings.stageTankReserve).toBeCloseTo(20, 1);
            }));

        it('AppSettings loads saved values', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                appSettings.maxGasDensity = 6;
                appSettings.primaryTankReserve = 31;
                appSettings.stageTankReserve = 21;

                sut.save();
                appSettings.maxGasDensity = 5.3;
                appSettings.primaryTankReserve = 32;
                appSettings.stageTankReserve = 22;
                sut.load();

                expect(appSettings.maxGasDensity).toBeCloseTo(6, 1);
                expect(appSettings.primaryTankReserve).toBeCloseTo(31, 1);
                expect(appSettings.stageTankReserve).toBeCloseTo(21, 1);
            }));

        it('Certification limits are loaded after save', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                const limits = { maxDepth: 40, maxDecoTime: 900, gasLimit: GasLimit.normoxicTrimix, ccrAllowed: false };
                appSettings.certificationLimits = limits;
                appSettings.hideBeyondCertifications = false;

                sut.save();
                appSettings.certificationLimits = {};
                appSettings.hideBeyondCertifications = true;
                sut.load();

                expect(appSettings.certificationLimits).toEqual(limits);
                expect(appSettings.hideBeyondCertifications).toBe(false);
            }));

        it('Reserve strategy of dive loads saved value', () => {
            localStorage.clear();

            sut.ensureDefault();
            options.reserveStrategy = ReserveStrategy.third;
            sut.save();
            options.reserveStrategy = ReserveStrategy.half;
            sut.load();

            expect(options.reserveStrategy).toEqual(ReserveStrategy.third);
        });

        it('Air breaks loads saved values', () => {
            localStorage.clear();

            sut.ensureDefault();
            options.airBreaks.enabled = true;
            options.airBreaks.oxygenDuration = 16;
            options.airBreaks.bottomGasDuration = 6;
            sut.save();

            options.airBreaks.enabled = false;
            options.airBreaks.oxygenDuration = 13;
            options.airBreaks.bottomGasDuration = 4;
            sut.load();

            expect(options.airBreaks).toEqual(new AirBreakOptions(true, 16, 6));
        });

        it('Rebreather options are loaded after save', inject([ViewSwitchService],
            (viewSwitch: ViewSwitchService) => {
                viewSwitch.isComplex = true;
                options.circuit = CircuitType.pscr;
                options.injectionRatio = 12;
                options.metabolicO2 = 1.5;
                sut.save();

                options.circuit = CircuitType.oc;
                options.injectionRatio = 8;
                options.metabolicO2 = 1;
                sut.load();

                const loadedOptions = TestBed.inject(DiveSchedules).dives[0].optionsService;
                expect(loadedOptions.circuit).toBe(CircuitType.pscr);
                expect(loadedOptions.injectionRatio).toBe(12);
                expect(loadedOptions.metabolicO2).toBeCloseTo(1.5, 6);
            }));

        describe('mCCR', () => {
            const useMccr = (viewSwitch: ViewSwitchService): void => {
                viewSwitch.isComplex = true;
                TestBed.inject(DiveSchedules).dives[0].tanksService.prepareForClosedCircuit();
                options.circuit = CircuitType.mccr;
                options.setpoint = 1.1;
                options.o2Flow = 1.2;
                options.loopVolume = 5;
            };

            const loadedOptions = (): OptionsService => TestBed.inject(DiveSchedules).dives[0].optionsService;

            it('Options are loaded after save', inject([ViewSwitchService], (viewSwitch: ViewSwitchService) => {
                useMccr(viewSwitch);
                sut.save();

                options.circuit = CircuitType.oc;
                options.setpoint = 1.3;
                options.o2Flow = 0.8;
                options.loopVolume = 6;
                sut.load();

                const loaded = loadedOptions();
                expect(loaded.circuit).toBe(CircuitType.mccr);
                expect(loaded.setpoint).toBeCloseTo(1.1, 6);
                expect(loaded.o2Flow).toBeCloseTo(1.2, 6);
                expect(loaded.loopVolume).toBeCloseTo(5, 6);
            }));

            it('Legacy rebreather without mCCR values loads defaults', inject([ViewSwitchService],
                (viewSwitch: ViewSwitchService) => {
                    useMccr(viewSwitch);
                    sut.save();
                    const stored = JSON.parse(localStorage.getItem('preferences') ?? '{}') as AppPreferences;
                    stored.dives.forEach(d => {
                        delete d.options.rebreather?.setpoint;
                        delete d.options.rebreather?.o2Flow;
                    });
                    localStorage.setItem('preferences', JSON.stringify(stored));

                    sut.load();

                    const loaded = loadedOptions();
                    expect(loaded.circuit).toBe(CircuitType.mccr);
                    expect(loaded.setpoint).toBeCloseTo(RebreatherDefaults.setpoint, 6);
                    expect(loaded.o2Flow).toBeCloseTo(RebreatherDefaults.o2Flow, 6);
                }));
        });

        describe('eCCR', () => {
            const useEccr = (viewSwitch: ViewSwitchService): void => {
                viewSwitch.isComplex = true;
                TestBed.inject(DiveSchedules).dives[0].tanksService.prepareForClosedCircuit();
                options.circuit = CircuitType.eccr;
                options.descentSetpoint = 0.6;
                options.bottomSetpoint = 1.2;
                options.decoSetpoint = 1.4;
                options.setpointSwitchDepth = 15;
            };

            const loadedOptions = (): OptionsService => TestBed.inject(DiveSchedules).dives[0].optionsService;

            it('eCCR options are loaded after save', inject([ViewSwitchService], (viewSwitch: ViewSwitchService) => {
                useEccr(viewSwitch);
                sut.save();

                options.circuit = CircuitType.oc;
                options.descentSetpoint = 0.7;
                options.bottomSetpoint = 1.1;
                options.decoSetpoint = 1.3;
                options.setpointSwitchDepth = 20;
                sut.load();

                const loaded = loadedOptions();
                expect(loaded.circuit).toBe(CircuitType.eccr);
                expect(loaded.descentSetpoint).toBeCloseTo(0.6, 6);
                expect(loaded.bottomSetpoint).toBeCloseTo(1.2, 6);
                expect(loaded.decoSetpoint).toBeCloseTo(1.4, 6);
                expect(loaded.setpointSwitchDepth).toBeCloseTo(15, 6);
            }));

            it('Legacy rebreather without eCCR values loads defaults', inject([ViewSwitchService],
                (viewSwitch: ViewSwitchService) => {
                    useEccr(viewSwitch);
                    sut.save();
                    const stored = JSON.parse(localStorage.getItem('preferences') ?? '{}') as AppPreferences;
                    stored.dives.forEach(d => {
                        delete d.options.rebreather?.descentSetpoint;
                        delete d.options.rebreather?.bottomSetpoint;
                        delete d.options.rebreather?.decoSetpoint;
                        delete d.options.rebreather?.setpointSwitchDepth;
                    });
                    localStorage.setItem('preferences', JSON.stringify(stored));

                    sut.load();

                    const loaded = loadedOptions();
                    expect(loaded.circuit).toBe(CircuitType.eccr);
                    expect(loaded.descentSetpoint).toBeCloseTo(RebreatherDefaults.descentSetpoint, 6);
                    expect(loaded.bottomSetpoint).toBeCloseTo(RebreatherDefaults.bottomSetpoint, 6);
                    expect(loaded.decoSetpoint).toBeCloseTo(RebreatherDefaults.decoSetpoint, 6);
                    expect(loaded.setpointSwitchDepth).toBeCloseTo(RebreatherDefaults.setpointSwitchDepth, 6);
                }));
        });

        it('Legacy preferences without rebreather load as open circuit', inject([ViewSwitchService],
            (viewSwitch: ViewSwitchService) => {
                viewSwitch.isComplex = true;
                options.circuit = CircuitType.pscr;
                sut.save();
                const stored = JSON.parse(localStorage.getItem('preferences') ?? '{}') as AppPreferences;
                stored.dives.forEach(d => delete d.options.rebreather);
                localStorage.setItem('preferences', JSON.stringify(stored));

                sut.load();

                const loadedOptions = TestBed.inject(DiveSchedules).dives[0].optionsService;
                expect(loadedOptions.isRebreather).toBe(false);
            }));

        it('Selected bailout profile is loaded after save', inject([ViewSwitchService],
            (viewSwitch: ViewSwitchService) => {
                viewSwitch.showBailoutProfile = true;
                sut.save();
                viewSwitch.showBailoutProfile = false;

                sut.load();

                expect(viewSwitch.showBailoutProfile).toBe(true);
            }));

        it('Legacy preferences without bailout profile show the dive profile', inject([ViewSwitchService],
            (viewSwitch: ViewSwitchService) => {
                viewSwitch.showBailoutProfile = true;
                sut.save();
                const stored = JSON.parse(localStorage.getItem('preferences') ?? '{}') as AppPreferences;
                delete stored.options.showBailoutProfile;
                localStorage.setItem('preferences', JSON.stringify(stored));

                sut.load();

                expect(viewSwitch.showBailoutProfile).toBe(false);
            }));

        it('CNS limits loads saved value', () => {
            options.getOptions().cnsLimits = CnsLimits.revised2025;
            sut.save();

            options.getOptions().cnsLimits = CnsLimits.noaa;
            sut.load();

            expect(options.getOptions().cnsLimits).toEqual(CnsLimits.revised2025);
        });

        it('CNS limits missing in saved preferences loads as NOAA', () => {
            sut.save();
            const saved = JSON.parse(localStorage.getItem('preferences') ?? '{}') as { dives: { options: Record<string, unknown> }[] };
            delete saved.dives[0].options['cnsLimits'];
            localStorage.setItem('preferences', JSON.stringify(saved));

            options.getOptions().cnsLimits = CnsLimits.revised2025;
            sut.load();

            expect(options.getOptions().cnsLimits).toEqual(CnsLimits.noaa);
        });
    });
});
