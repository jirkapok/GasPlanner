import { OptionsService } from './options.service';
import { PlanUrlSerialization } from './PlanUrlSerialization';
import { Preferences } from './preferences';
import { TanksService } from './tanks.service';
import { UnitConversion } from './UnitConversion';
import { ViewStates } from './viewStates';
import { ViewSwitchService } from './viewSwitchService';
import { DepthsService } from './depths.service';
import { ReloadDispatcher } from './reloadDispatcher';
import { DiveSchedules } from './dive.schedules';
import { englishCircuitNames } from './circuit-names.testing';
import { SettingsNormalizationService } from './settings-normalization.service';
import {
    AirBreakOptions, CircuitType, CnsLimits, Diver,
    RebreatherDefaults, RebreatherOptions,
    ReserveStrategy
} from 'scuba-physics';
import { ApplicationSettingsService } from './ApplicationSettings';
import { QuizService } from './learn/quiz.service';
import { LanguageService } from './language.service';

class TestSut {
    constructor(
        public schedules: DiveSchedules,
        public viewSwitch: ViewSwitchService,
        public units: UnitConversion,
        public urlSerialization: PlanUrlSerialization,
        public appSettings: ApplicationSettingsService) {
    }

    public get options(): OptionsService {
        return this.schedules.selectedOptions;
    }

    public get depths(): DepthsService {
        return this.schedules.selectedDepths;
    }

    public get tanksService(): TanksService {
        return this.schedules.selectedTanks;
    }
}

describe('Url Serialization', () => {
    // because we need custom instances to compare
    const createSimpleSut = (imperial = false): TestSut => {
        const units = new UnitConversion();
        const dispatcher = new ReloadDispatcher();
        units.imperialUnits = imperial;
        const schedules = new DiveSchedules(units, dispatcher, englishCircuitNames());
        const viewSwitch = new ViewSwitchService(schedules);
        const appSettings = new ApplicationSettingsService(units);
        const language = { currentLanguage: 'en', setLanguage: () => { /* noop */ } } as unknown as LanguageService;
        const preferences = new Preferences(viewSwitch, units, schedules, appSettings, new ViewStates(), new QuizService(), language);
        const normalization = new SettingsNormalizationService(units, appSettings, schedules);
        const urlSerialization = new PlanUrlSerialization(viewSwitch, units, normalization,
            schedules, appSettings, preferences);
        const firstDive = schedules.dives[0];
        firstDive.depths.setSimple();
        return new TestSut(schedules, viewSwitch, units, urlSerialization, appSettings);
    };

    const createSimplePlan = () => {
        const simpleSut = createSimpleSut();
        simpleSut.tanksService.tanks[0].size = 18;
        return simpleSut;
    };

    const createComplexSut = () => {
        const created = createSimpleSut();
        created.viewSwitch.isComplex = true;
        created.tanksService.addTank();
        created.depths.addSegment();
        return created;
    };

    /** in metric */
    let complexSut: TestSut;
    let simpleViewUrl: string;
    let complexViewUrl: string;

    beforeEach(() => {
        complexSut = createComplexSut();
        complexViewUrl = complexSut.urlSerialization.toUrl();

        const simplePlan = createSimplePlan();
        simpleViewUrl = simplePlan.urlSerialization.toUrl();
    });

    const expectSelectedEquals = (current: TestSut, expected: TestSut): void => {
        const toExpect = {
            plan: expected.depths.segments,
            tanks: expected.tanksService.tankData,
            diver: expected.options.getDiver(),
            options: expected.options.getOptions(),
        };

        const toCompare = {
            plan: current.depths.segments,
            tanks: current.tanksService.tankData,
            diver: current.options.getDiver(),
            options: current.options.getOptions(),
        };

        expect(toCompare).toEqual(toExpect);
    };

    it('Generates valid url characters', () => {
        const isValid = /[-a-zA-Z0-9@:%_+.~#&//=]*/g.test(complexViewUrl);
        expect(isValid).toBeTruthy();
    });

    it('Generates url of selected dive for multiple dives', () => {
        complexSut.schedules.add();
        complexSut.schedules.selected = complexSut.schedules.dives[0];
        const url = complexSut.urlSerialization.toUrl();
        const urlExpected = complexSut.urlSerialization.toUrlFor(complexSut.schedules.dives[0].id);
        expect(urlExpected).toEqual(url);
    });

    it('Serialize application options', () => {
        complexSut.viewSwitch.isComplex = true;
        complexSut.units.imperialUnits = true;
        const url = complexSut.urlSerialization.toUrl();
        expect(url).toContain('ao=1,1');
    });

    it('Decodes url for facebook link', () => {
        const encodedParams = encodeURIComponent(complexViewUrl);
        const current = createSimpleSut();
        current.urlSerialization.fromUrl(encodedParams);
        current.schedules.remove(current.schedules.dives[0]); // because the dive was added
        expectSelectedEquals(current, complexSut);
    });

    it('Complex plan in imperial units still generates url below 2048 characters', () => {
        const current = createSimpleSut(true);
        // tests the limits of url serialization
        // long enough with precise imperial values, still bellow 2k characters
        // consider rounding the workPressure to 3 digits to shorten,
        // since it leads to not loosing precision on tank size on first 3 decimals
        for (let index = 0; index < 22; index++) {
            current.tanksService.addTank();
            current.depths.addSegment();
        }

        const result = current.urlSerialization.toUrl();
        expect(result.length).toBeLessThan(2048);
    });

    it('AppSettings arn`t part of url', () => {
        complexSut.appSettings.maxGasDensity = 6;
        complexSut.appSettings.primaryTankReserve = 21;
        complexSut.appSettings.stageTankReserve = 22;
        complexSut.urlSerialization.fromUrl(complexViewUrl);

        expect(complexSut.appSettings.maxGasDensity).toBeCloseTo(6, 1);
        expect(complexSut.appSettings.primaryTankReserve).toBeCloseTo(21, 1);
        expect(complexSut.appSettings.stageTankReserve).toBeCloseTo(22, 1);
    });

    describe('Disabled tank', () => {
        it('Serializes disabled flag only for disabled tank', () => {
            complexSut.tanksService.tanks[1].enabled = false;
            const url = complexSut.urlSerialization.toUrl();
            expect(url.split('&')[0]).toBe('t=1-15-0-200-0.209-0,2-11.1-0-200-0.209-0-0');
        });

        it('Round trips disabled tank', () => {
            complexSut.tanksService.tanks[1].enabled = false;
            const url = complexSut.urlSerialization.toUrl();
            const current = createSimpleSut();
            current.urlSerialization.fromUrl(url);
            expect(current.tanksService.tanks[1].enabled).toBe(false);
            expect(current.tanksService.tanks[0].enabled).toBe(true);
        });

        it('Url without flag loads enabled tanks', () => {
            complexSut.urlSerialization.fromUrl(complexViewUrl);
            expect(complexSut.tanksService.tanks[1].enabled).toBe(true);
        });
    });

    describe('Diver options', () => {
        it('Serialize both Rmv and stressRmv', () => {
            expect(simpleViewUrl).toContain('di=20,30');
        });

        it('Deserialize both missing Rmv and stressRmv', () => {
            const missingStressUrl = 't=1-18-0-200-0.209-0&' +
                'de=0-30-102-1,30-30-618-1&' +
                'di=24&' +
                'o=0,9,6,3,3,18,2,0.85,0.4,3,1.6,30,1.4,10,1,1,0,2,1&' +
                'ao=0,0';
            complexSut.urlSerialization.fromUrl(missingStressUrl);
            expect(complexSut.schedules.selected.optionsService.getDiver()).toEqual(new Diver(24, 36));
        });
    });

    describe('Air break options', () => {
        it('Serialize air break options', () => {
            expect(simpleViewUrl).toContain('o=0,9,3,3,3,18,2,0.85,0.4,3,1.6,30,1.4,10,1,1,0,2,1,0,20,5,1,1&');
        });

        it('Deserialize missing Air break options', () => {
            const missingStressUrl = 't=1-18-0-200-0.209-0&' +
                'de=0-30-102-1,30-30-618-1&' +
                'di=24&' +
                'o=0,9,6,3,3,18,2,0.85,0.4,3,1.6,30,1.4,10,1,1,0,2,1&' +
                'ao=0,0';
            complexSut.urlSerialization.fromUrl(missingStressUrl);
            expect(complexSut.schedules.selected.optionsService.airBreaks)
                .toEqual(new AirBreakOptions(true, 20, 5));
        });

        it('Deserialize Air break options', () => {
            const missingStressUrl = 't=1-18-0-200-0.209-0&' +
                'de=0-30-102-1,30-30-618-1&' +
                'di=24&' +
                'o=0,9,6,3,3,18,2,0.85,0.4,3,1.6,30,1.4,10,1,1,0,2,1,1,17,3&' +
                'ao=0,0';
            complexSut.urlSerialization.fromUrl(missingStressUrl);
            expect(complexSut.schedules.selected.optionsService.airBreaks)
                .toEqual(new AirBreakOptions(true, 17, 3));
        });
    });

    describe('Rebreather', () => {
        const preCcrUrl = 't=1-18-0-200-0.209-0&' +
            'de=0-30-102-1,30-30-618-1&' +
            'di=24&' +
            'o=0,9,6,3,3,18,2,0.85,0.4,3,1.6,30,1.4,10,1,1,0,2,1,1,20,5&' +
            'ao=1,0';

        const usePscr = (sut: TestSut): void => {
            sut.options.circuit = CircuitType.pscr;
            sut.options.injectionRatio = 10;
            sut.options.metabolicO2 = 1.2;
        };

        const mccrTanks = 't=1-12-0-200-0.21-0,2-3-0-200-1-0';
        const useMccr = (sut: TestSut): void => {
            sut.schedules.selected.tanksService.prepareForClosedCircuit();
            sut.options.circuit = CircuitType.mccr;
            sut.options.o2Flow = 1.1;
            sut.options.loopVolume = 5;
            sut.options.setpoint = 1.2;
        };

        it('Serializes mCCR with target ppO2 as last value', () => {
            useMccr(complexSut);
            const url = complexSut.urlSerialization.toUrl();
            expect(url).toContain('&r=3,8,1,1.1,5,1.2,0.7,1.1,1.3,20&');
        });

        it('Round trips mCCR options', () => {
            useMccr(complexSut);
            const url = complexSut.urlSerialization.toUrl();
            const current = createComplexSut();
            current.urlSerialization.fromUrl(url);
            expect(current.options.getOptions().rebreather).toEqual(complexSut.options.getOptions().rebreather);
        });

        it('Partial mCCR group falls back to defaults', () => {
            const url = preCcrUrl.replace('t=1-18-0-200-0.209-0', mccrTanks) + '&r=3,8,1,1.2';
            complexSut.urlSerialization.fromUrl(url);
            const rebreather = complexSut.schedules.selected.optionsService.getOptions().rebreather;
            expect(rebreather.circuit).toBe(CircuitType.mccr);
            expect(rebreather.o2Flow).toBe(1.2);
            expect(rebreather.loopVolume).toBe(RebreatherDefaults.loopVolume);
            expect(rebreather.setpoint).toBe(RebreatherDefaults.setpoint);
        });

        const useEccr = (sut: TestSut): void => {
            sut.schedules.selected.tanksService.prepareForClosedCircuit();
            sut.options.circuit = CircuitType.eccr;
            sut.options.descentSetpoint = 0.6;
            sut.options.bottomSetpoint = 1.2;
            sut.options.decoSetpoint = 1.4;
            sut.options.setpointSwitchDepth = 15;
        };

        it('Serializes eCCR setpoints and switch depth as last values', () => {
            useEccr(complexSut);
            const url = complexSut.urlSerialization.toUrl();
            expect(url).toContain('&r=4,8,1,0.8,6,1.3,0.6,1.2,1.4,15&');
        });

        it('Round trips eCCR options', () => {
            useEccr(complexSut);
            const url = complexSut.urlSerialization.toUrl();
            const current = createComplexSut();
            current.urlSerialization.fromUrl(url);
            expect(current.options.getOptions().rebreather).toEqual(complexSut.options.getOptions().rebreather);
        });

        it('Partial eCCR group falls back to defaults', () => {
            const url = preCcrUrl.replace('t=1-18-0-200-0.209-0', mccrTanks) + '&r=4,8,1';
            complexSut.urlSerialization.fromUrl(url);
            const rebreather = complexSut.schedules.selected.optionsService.getOptions().rebreather;
            expect(rebreather.circuit).toBe(CircuitType.eccr);
            expect(rebreather.descentSetpoint).toBe(RebreatherDefaults.descentSetpoint);
            expect(rebreather.bottomSetpoint).toBe(RebreatherDefaults.bottomSetpoint);
            expect(rebreather.decoSetpoint).toBe(RebreatherDefaults.decoSetpoint);
            expect(rebreather.setpointSwitchDepth).toBe(RebreatherDefaults.setpointSwitchDepth);
        });

        it('Stage 3 mCCR url loads unchanged', () => {
            const url = preCcrUrl.replace('t=1-18-0-200-0.209-0', mccrTanks) + '&r=3,8,1,0.9,5,1.2';
            complexSut.urlSerialization.fromUrl(url);
            const rebreather = complexSut.schedules.selected.optionsService.getOptions().rebreather;
            expect(rebreather.circuit).toBe(CircuitType.mccr);
            expect(rebreather.o2Flow).toBe(0.9);
            expect(rebreather.loopVolume).toBe(5);
            expect(rebreather.setpoint).toBe(1.2);
            expect(rebreather.descentSetpoint).toBe(RebreatherDefaults.descentSetpoint);
        });

        it('mCCR doesn\'t require descent setpoint lower than bottom setpoint', () => {
            const url = preCcrUrl.replace('t=1-18-0-200-0.209-0', mccrTanks) + '&r=3,8,1,0.8,6,1.3,1.2,1.1,1.3,20';
            complexSut.urlSerialization.fromUrl(url);
            const rebreather = complexSut.schedules.selected.optionsService.getOptions().rebreather;
            expect(rebreather.circuit).toBe(CircuitType.mccr);
            expect(rebreather.descentSetpoint).toBe(1.2);
        });

        it('Stage 2 pSCR url loads unchanged', () => {
            complexSut.urlSerialization.fromUrl(preCcrUrl + '&r=2,8,1');
            const rebreather = complexSut.schedules.selected.optionsService.getOptions().rebreather;
            expect(rebreather.circuit).toBe(CircuitType.pscr);
            expect(rebreather.injectionRatio).toBe(8);
            expect(rebreather.metabolicO2).toBe(1);
        });

        it('Open circuit url has no rebreather group', () => {
            expect(complexViewUrl).not.toContain('&r=');
        });

        it('Serializes pSCR as rebreather group', () => {
            usePscr(complexSut);
            const url = complexSut.urlSerialization.toUrl();
            // all values written for every rebreather, so indexes stay stable
            expect(url).toContain('&r=2,10,1.2,0.8,6,1.3,0.7,1.1,1.3,20&');
        });

        it('Round trips pSCR options', () => {
            usePscr(complexSut);
            const url = complexSut.urlSerialization.toUrl();
            const current = createComplexSut();
            current.urlSerialization.fromUrl(url);
            expect(current.options.getOptions().rebreather).toEqual(complexSut.options.getOptions().rebreather);
        });

        it('URL without r falls back to OC dive configuration', () => {
            complexSut.urlSerialization.fromUrl(preCcrUrl);
            const loaded = complexSut.schedules.selected.optionsService;
            expect(loaded.getOptions().rebreather).toEqual(new RebreatherOptions());
            expect(loaded.isRebreather).toBe(false);
            const reserialized = complexSut.urlSerialization.toUrl();
            expect(reserialized).not.toContain('&r=');
        });

        it('Partial rebreather group falls back to defaults', () => {
            complexSut.urlSerialization.fromUrl(preCcrUrl + '&r=2');
            const rebreather = complexSut.schedules.selected.optionsService.getOptions().rebreather;
            expect(rebreather.circuit).toBe(CircuitType.pscr);
            expect(rebreather.injectionRatio).toBe(RebreatherDefaults.injectionRatio);
            expect(rebreather.metabolicO2).toBe(RebreatherDefaults.metabolicO2);
        });

        it('Redundant rebreather values are ignored', () => {
            complexSut.urlSerialization.fromUrl(preCcrUrl + '&r=2,10,1.2,0.8,6,1.3,0.7,1.1,1.3,20,5,abc');
            const rebreather = complexSut.schedules.selected.optionsService.getOptions().rebreather;
            expect(rebreather.circuit).toBe(CircuitType.pscr);
            expect(rebreather.injectionRatio).toBe(10);
            expect(rebreather.metabolicO2).toBe(1.2);
        });

        describe('Skips loading invalid rebreather group', () => {
            const assertSkipped = (rebreatherParam: string, tanksOrAppOptions = 'ao=1,0'): void => {
                const current = createComplexSut();
                const replaced = tanksOrAppOptions.startsWith('t=') ? 't=1-18-0-200-0.209-0' : 'ao=1,0';
                const url = preCcrUrl.replace(replaced, tanksOrAppOptions) + rebreatherParam;
                current.urlSerialization.fromUrl(url);
                expectSelectedEquals(current, complexSut);
            };

            it('Unknown circuit', () => {
                assertSkipped('&r=9,10,1');
            });

            it('Circuit not supported yet', () => {
                assertSkipped('&r=10,10,1');
            });

            it('Injection ratio out of range', () => {
                assertSkipped('&r=2,50,1');
            });

            it('Metabolic O2 out of range', () => {
                assertSkipped('&r=2,10,10');
            });

            it('Not a number', () => {
                assertSkipped('&r=2,abc,1');
            });

            it('Target ppO2 out of range', () => {
                assertSkipped('&r=3,8,1,0.8,6,1.7', mccrTanks);
            });

            it('Oxygen flow out of range', () => {
                assertSkipped('&r=3,8,1,0.1,6,1.3', mccrTanks);
            });

            it('Loop volume out of range', () => {
                assertSkipped('&r=3,8,1,0.8,20,1.3', mccrTanks);
            });

            it('mCCR second tank is not oxygen', () => {
                assertSkipped('&r=3,8,1,0.8,6,1.3', 't=1-12-0-200-0.21-0,2-3-0-200-0.5-0');
            });

            it('mCCR with single tank', () => {
                assertSkipped('&r=3,8,1,0.8,6,1.3', 't=1-18-0-200-0.209-0');
            });

            it('eCCR setpoint out of range', () => {
                assertSkipped('&r=4,8,1,0.8,6,1.3,0.7,1.7,1.3,20', mccrTanks);
            });

            it('eCCR switch depth too shallow', () => {
                assertSkipped('&r=4,8,1,0.8,6,1.3,0.7,1.1,1.3,2', mccrTanks);
            });

            it('eCCR switch depth too deep', () => {
                assertSkipped('&r=4,8,1,0.8,6,1.3,0.7,1.1,1.3,40', mccrTanks);
            });

            it('eCCR descent setpoint higher than bottom setpoint', () => {
                assertSkipped('&r=4,8,1,0.8,6,1.3,1.2,1.1,1.3,20', mccrTanks);
            });

            it('eCCR descent setpoint higher than default bottom setpoint', () => {
                assertSkipped('&r=4,8,1,0.8,6,1.3,1.2', mccrTanks);
            });

            it('eCCR second tank is not oxygen', () => {
                assertSkipped('&r=4,8,1', 't=1-12-0-200-0.21-0,2-3-0-200-0.5-0');
            });

            it('eCCR with single tank', () => {
                assertSkipped('&r=4,8,1', 't=1-18-0-200-0.209-0');
            });

            it('Rebreather in simple view', () => {
                assertSkipped('&r=2,10,1', 'ao=0,0');
            });
        });
    });

    describe('CNS limits', () => {
        const urlWithoutCnsLimits = 't=1-18-0-200-0.209-0&' +
            'de=0-30-102-1,30-30-618-1&' +
            'di=24&' +
            'o=0,9,6,3,3,18,2,0.85,0.4,3,1.6,30,1.4,10,1,1,0,2,1,1,17,3&' +
            'ao=0,0';

        it('Serialize and deserialize revised CNS limits', () => {
            complexSut.options.getOptions().cnsLimits = CnsLimits.revised2025;
            const url = complexSut.urlSerialization.toUrl();

            const current = createSimpleSut();
            current.urlSerialization.fromUrl(url);

            expect(current.options.getOptions().cnsLimits).toEqual(CnsLimits.revised2025);
        });

        it('Deserialize missing CNS limits as NOAA', () => {
            complexSut.options.getOptions().cnsLimits = CnsLimits.revised2025;
            complexSut.urlSerialization.fromUrl(urlWithoutCnsLimits);
            expect(complexSut.options.getOptions().cnsLimits).toEqual(CnsLimits.noaa);
        });

        it('Ignores url with unknown CNS limits', () => {
            complexSut.urlSerialization.fromUrl(urlWithoutCnsLimits.replace('1,17,3&', '1,17,3,9&'));
            expect(complexSut.options.getOptions().cnsLimits).toEqual(CnsLimits.noaa);
            expect(complexSut.options.airBreaks).not.toEqual(new AirBreakOptions(true, 17, 3));
        });
    });

    describe('Reserve strategy', () => {
        const urlWithoutStrategy = 't=1-18-0-200-0.209-0&' +
            'de=0-30-102-1,30-30-618-1&' +
            'di=24&' +
            'o=0,9,6,3,3,18,2,0.85,0.4,3,1.6,30,1.4,10,1,1,0,2,1,1,17,3,1&' +
            'ao=0,0';

        it('Serialize and deserialize strategy', () => {
            complexSut.options.reserveStrategy = ReserveStrategy.third;
            const url = complexSut.urlSerialization.toUrl();

            const current = createSimpleSut();
            current.urlSerialization.fromUrl(url);

            expect(current.options.reserveStrategy).toEqual(ReserveStrategy.third);
        });

        it('Deserialize missing strategy as all usable', () => {
            complexSut.options.reserveStrategy = ReserveStrategy.third;
            complexSut.urlSerialization.fromUrl(urlWithoutStrategy);
            expect(complexSut.options.reserveStrategy).toEqual(ReserveStrategy.all);
        });

        it('Ignores url with unknown strategy', () => {
            complexSut.options.reserveStrategy = ReserveStrategy.third;
            complexSut.urlSerialization.fromUrl(urlWithoutStrategy.replace('1,17,3,1&', '1,17,3,1,9&'));
            expect(complexSut.options.reserveStrategy).toEqual(ReserveStrategy.third);
        });
    });

    describe('Complex vs. Simple view', () => {
        it('Load complex plan to simple view',() => {
            const current = createSimpleSut();
            current.urlSerialization.fromUrl(complexViewUrl);
            expectSelectedEquals(current, complexSut);
            expect(current.viewSwitch.isComplex).toBeTruthy();
        });

        it('Load simple plan to simple view', () => {
            const current = createSimpleSut();
            current.urlSerialization.fromUrl(simpleViewUrl);
            const simpleSut = createSimplePlan();
            expectSelectedEquals(current, simpleSut);
            expect(current.viewSwitch.isComplex).toBeFalsy();
        });

        it('Load simple plan to complex view', () => {
            const simpleSut = createSimplePlan();
            const urlParams = simpleSut.urlSerialization.toUrl();
            complexSut.urlSerialization.fromUrl(urlParams);
            expectSelectedEquals(simpleSut, complexSut);
            expect(complexSut.viewSwitch.isComplex).toBeTruthy();
        });

        it('Restore complex to complex', () => {
            const currentComplex = createSimpleSut();
            currentComplex.viewSwitch.isComplex = true;
            currentComplex.urlSerialization.fromUrl(complexViewUrl);
            expectSelectedEquals(currentComplex, complexSut);
            expect(currentComplex.viewSwitch.isComplex).toBeTruthy();
        });

        it('Load complex plan with one descent segment only', () => {
            const source = createSimpleSut();
            source.viewSwitch.isComplex = true;
            source.depths.removeSegment(source.depths.levels[1]);
            const url = source.urlSerialization.toUrl();

            const current = createSimpleSut();
            current.urlSerialization.fromUrl(url);

            expectSelectedEquals(current, source);
        });

        // Solutions considered:
        // * Prolong duration shorter than one minute - with small differences, but it is acceptable.
        //   Also keeps aligned the UI for both views minimum 1 minute.
        // * Allow shorter duration than 1 min -> issue with infinite descent/ascent speed - too much work.
        // * Don't allow it - edge case not supported is to aggressive. We should support it.
        it('Restore short descent duration from simple to complex', () => {
            const currentComplex = createSimpleSut();
            currentComplex.viewSwitch.isComplex = true;

            // 15 m/60 minutes - dive created in simple view, descent takes only 54 seconds, which is invalid in complex view
            const fastDescentUrl = '?t=1-15-0-200-0.209-0,2-11.1-0-200-1-0&' +
                                          'de=0-15-54-1,15-15-3546-1&' +
                                          'di=20&o=0,9,9,9,3,18,2,0.85,0.4,5,1.6,30,1.4,10,1,1,0,2,1&ao=1,0';
            currentComplex.urlSerialization.fromUrl(fastDescentUrl);

            // not fixing the value, allowing to restore invalid values
            expect(currentComplex.depths.levels[0].duration).toBeCloseTo(0.9, 0);
        });
    });

    describe('Load dive by Url', () => {
        it('Does not add new dive on Refresh', () => {
            const currentSimple = createSimplePlan();
            currentSimple.urlSerialization.fromUrl(simpleViewUrl);
            currentSimple.urlSerialization.fromUrl(simpleViewUrl);
            currentSimple.urlSerialization.fromUrl(simpleViewUrl);
            expect(currentSimple.schedules.length).toEqual(1);
        });

        it('Adds new dive', () => {
            const currentSimple = createSimpleSut();
            currentSimple.urlSerialization.fromUrl(simpleViewUrl);
            currentSimple.urlSerialization.fromUrl(simpleViewUrl);
            expect(currentSimple.schedules.length).toEqual(2);
        });

        it('Ignores complex view flag when searching for current dive', () => {
            const currentSimple = createSimplePlan();
            currentSimple.viewSwitch.isComplex = true;
            currentSimple.urlSerialization.fromUrl(simpleViewUrl);
            currentSimple.urlSerialization.fromUrl(simpleViewUrl);
            expect(currentSimple.schedules.length).toEqual(1);
        });
    });

    describe('Surface interval', () => {
        it('Creates 1. dive url without surface interval', () => {
            const sut = createSimplePlan();
            const diveUrl = sut.urlSerialization.toUrlFor(1);
            expect(diveUrl.indexOf('&si=')).toEqual(-1);
        });

        it('Creates 2. dive url with surface interval', () => {
            const sut = createSimplePlan();
            const dive = sut.schedules.add();
            dive.apply30MinutesSurfaceInterval(); // default dive has no surface interval
            const diveUrl = sut.urlSerialization.toUrlFor(dive.id);
            expect(diveUrl.indexOf('&si=')).not.toEqual(-1);
        });

        it('Restores dive surface interval', () => {
            const source = createSimpleSut();
            const dive = source.schedules.add();
            dive.apply30MinutesSurfaceInterval();
            const urlWithSurfaceInterval = source.urlSerialization.toUrlFor(dive.id);
            const current = createSimpleSut();
            current.urlSerialization.fromUrl(urlWithSurfaceInterval);
            expect(current.schedules.length).toEqual(2);
            expect(current.schedules.dives[1].surfaceInterval).toEqual(1800);
        });
    });

    describe('Rock bottom time', () => {
        it('Default deepest point is not part of url', () => {
            expect(complexViewUrl.indexOf('&rb=')).toEqual(-1);
        });

        it('Restores custom rock bottom time', () => {
            const source = createComplexSut();
            source.depths.rockBottomTime = source.depths.rockBottomMaxTime;
            const url = source.urlSerialization.toUrl();
            expect(url.indexOf('&rb=')).not.toEqual(-1);

            const current = createComplexSut();
            current.urlSerialization.fromUrl(url);
            expect(current.depths.rockBottomTime).toEqual(source.depths.rockBottomTime);
        });

        it('Url without rock bottom time loads deepest point', () => {
            const current = createComplexSut();
            current.depths.rockBottomTime = current.depths.rockBottomMaxTime;
            current.urlSerialization.fromUrl(complexViewUrl);
            expect(current.depths.rockBottomTime).toEqual(0);
        });

        it('Simple view does not write the custom time', () => {
            const source = createComplexSut();
            source.depths.rockBottomTime = source.depths.rockBottomMaxTime;
            source.viewSwitch.isComplex = false;
            expect(source.urlSerialization.toUrl().indexOf('&rb=')).toEqual(-1);
        });

        it('Invalid custom time is not loaded', () => {
            const current = createComplexSut();
            current.urlSerialization.fromUrl(`${complexViewUrl}&rb=999999`);
            expect(current.depths.rockBottomTime).toEqual(0);
        });

        it('Negative custom time is not loaded', () => {
            const current = createComplexSut();
            current.urlSerialization.fromUrl(`${complexViewUrl}&rb=-5`);
            expect(current.depths.rockBottomTime).toEqual(0);
        });
    });

    describe('Switching units', () => {
        it('From metric units', () => {
            complexSut.tanksService.firstTank.size = 24;
            const url = complexSut.urlSerialization.toUrl();
            const current = createSimpleSut(true);
            current.tanksService.firstTank.workingPressure = 250;
            current.urlSerialization.fromUrl(url);

            const firstTank = current.tanksService.firstTank;
            // since working pressure is the main difference and affects size
            expect(firstTank.workingPressure).toBeCloseTo(3442, 3);
            expect(firstTank.tank.size).toBeCloseTo(23.995, 3);
        });

        it('From imperial units', () => {
            const source = createSimpleSut(true);
            source.tanksService.firstTank.size = 240;
            const url = source.urlSerialization.toUrl();
            complexSut.urlSerialization.fromUrl(url);

            const firstTank = complexSut.tanksService.firstTank;
            expect(firstTank.workingPressure).toBeCloseTo(0);
            expect(firstTank.size).toBeCloseTo(28.6, 3);
        });

        it('Switching units corrects out of metric range values', () => {
            const source = createSimpleSut(true);
            // still valid value in imperial, but not in metric
            source.tanksService.firstTank.size = 1;
            const url = source.urlSerialization.toUrl();
            complexSut.urlSerialization.fromUrl(url);

            const firstTank = complexSut.tanksService.firstTank;
            expect(firstTank.size).toBeCloseTo(1, 3);
        });
    });

    describe('Skips loading', () => {
        const assertImported = (urlParams: string): void => {
            const current = createComplexSut();
            current.urlSerialization.fromUrl(urlParams);
            expectSelectedEquals(current, complexSut);
        };

        it('Invalid url values', () => {
            // 2 tanks in simple mode, which isn't valid
            const urlParams = 't=1-15-0-210-0.209-0,2-11-0-200-0.5-0&de=0-30-102-1,30-30-618-1&' +
                'di=20&o=0,9,6,3,3,18,2,0.85,0.4,3,1.6,30,1.4,10,1,1,0,2,1&ao=0,0';
            assertImported(urlParams);
        });

        it('Invalid working pressure in metric', () => {
            const urlParams = 't=1-15-220-210-0.209-0,2-11.1-0-200-0.209-0&de=0-30-102-1,30-30-618-1,30-30-600-1&' +
                'di=20&o=0,9,6,3,3,18,2,0.85,0.4,3,1.6,30,1.4,10,1,1,0,2,1&ao=1,0';
            assertImported(urlParams);
        });

        it('Invalid working pressure in imperial', () => {
            const urlParams = 't=1-15-220-210-0.209-0,2-11.1-0-200-0.209-0&de=0-30-102-1,30-30-618-1,30-30-600-1&' +
                'di=20&o=0,9,6,3,3,18,2,0.85,0.4,3,1.6,30,1.4,10,1,1,0,2,1&ao=1,1';
            const current = createComplexSut();
            current.urlSerialization.fromUrl(urlParams);
            expectSelectedEquals(current, complexSut);
        });

        it('Empty string', () => {
            assertImported('');
        });

        it('Null string', () => {
            const planUrl: unknown = null;
            assertImported(<string>planUrl);
        });
    });
});
