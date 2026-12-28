import { MockInstance } from 'vitest';
import {
    CalculatedProfile, CalculatedProfileStatistics,
    Event, EventType, StandardGases, Time,
    ReserveStrategy, ViolationKind
} from 'scuba-physics';
import _ from 'lodash';
import { PlannerService } from './planner.service';
import { OptionExtensions } from './Options.testing';
import { inject, TestBed } from '@angular/core/testing';
import { PlanningTasks } from '../workers/planning.tasks';
import {
    ConsumptionRequestDto,
    ConsumptionResultDto, DiveInfoRequestDto,
    DiveInfoResultDto,
    ProfileResultDto
} from './serialization.model';
import { DtoSerialization } from './dtoSerialization';
import { UnitConversion } from './UnitConversion';
import { TanksService } from './tanks.service';
import { OptionsService } from './options.service';
import { DepthsService } from './depths.service';
import { SettingsNormalizationService } from './settings-normalization.service';
import { ViewStates } from './viewStates';
import { DiveResults } from './diveresults';
import { ReloadDispatcher } from './reloadDispatcher';
import { DiveSchedules } from './dive.schedules';
import { ApplicationSettingsService } from './ApplicationSettings';
import { ViewSwitchService } from './viewSwitchService';
import { plannerTestProviders } from '../../testing/plan.testing';
import { withCachedPlanning } from '../../testing/cachedPlanning.testing';

describe('PlannerService', () => {
    let planner: PlannerService;
    let tanksService: TanksService;
    let depthsService: DepthsService;
    let dive: DiveResults;
    let optionsService: OptionsService;
    let dispatcher: ReloadDispatcher;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            declarations: [],
            providers: [
                ...plannerTestProviders, SettingsNormalizationService, ViewStates
            ],
            imports: []
        }).compileComponents();

        planner = TestBed.inject(PlannerService);
        const selectedDive = TestBed.inject(DiveSchedules).selected;
        tanksService = selectedDive.tanksService;
        optionsService = selectedDive.optionsService;
        depthsService = selectedDive.depths;
        dive = selectedDive.diveResult;
        OptionExtensions.applySimpleSpeeds(optionsService.getOptions());
        optionsService.problemSolvingDuration = 2;
        optionsService.useSafetyOn();
        depthsService.plannedDepth = 30;
        dispatcher = TestBed.inject(ReloadDispatcher);
    });

    const calculateDefaultDive = (): void => withCachedPlanning(() => planner.calculate(1));

    describe('Still running', () => {
        afterEach(() => {
            vi.useRealTimers();
        });

        it('Keeps finished results after still running check', () => {
            vi.useFakeTimers();
            planner.calculate(1);

            vi.advanceTimersByTime(500);
            expect(dive.calculated).toBe(true);
            expect(dive.running).toBe(false);
            expect(dive.wayPoints.length).toBeGreaterThan(0);
        });
    });

    describe('Events are fired', () => {
        let profilesReceived: (number | undefined)[];
        let infosReceived: (number | undefined)[];

        beforeEach(() => {
            profilesReceived = [];
            infosReceived = [];
            dispatcher.wayPointsCalculated$.subscribe((source) => profilesReceived.push(source));
            dispatcher.infoCalculated$.subscribe((source) => infosReceived.push(source));
            TestBed.inject(DiveSchedules).add();
            planner.calculate(2);
        });

        it('Profile calculated with correct dive id', () => {
            expect(profilesReceived).toEqual([2]);
        });

        it('Info calculated with correct dive id', () => {
            expect(infosReceived).toEqual([2]);
        });
    });

    it('Tissues history is kept as received from the worker without copying', () => {
        const diveInfoSpy = vi.spyOn(PlanningTasks, 'diveInfo');
        planner.calculate(1);
        const lastResult = diveInfoSpy.mock.results[diveInfoSpy.mock.results.length - 1];
        const received = (lastResult.value as DiveInfoResultDto).tissues;
        expect(dive.tissues).toBe(received);
    });

    describe('Dive info calculated', () => {
        beforeEach(calculateDefaultDive);

        it('No deco limit is calculated', () => {
            const noDecoLimit = dive.noDecoTime;
            expect(noDecoLimit).toEqual(13);
        });

        it('Tissues history is calculated for every second', () => {
            expect(DtoSerialization.tissuesHistorySamples(dive.tissues)).toEqual(dive.ceilings.length);
            expect(dive.tissues.length).toBeGreaterThan(0);
        });

        it('OTU limit is calculated', () => {
            const otuLimit = dive.otu;
            expect(otuLimit).toBeCloseTo(8.2858, 4);
        });

        it('CNS limit is calculated', () => {
            const cnsLimit = dive.cns;
            expect(cnsLimit).toBeCloseTo(2.928569, 6);
        });

        it('Daily CNS is calculated', () => {
            expect(dive.dailyCns).toBeCloseTo(3.048016, 6);
            expect(dive.cnsExposures.length).toBeCloseTo(5, 6);
        });

        it('Highest density is calculated', () => {
            const highestDensity = dive.highestDensity;
            expect(highestDensity.gas).toEqual(StandardGases.air);
            expect(highestDensity.depth).toEqual(30);
            expect(highestDensity.density).toBeCloseTo(5.094, 3);
        });
    });

    describe('CNS limits', () => {
        // EAN32 at 30 m is ppO2 1.28 bar, where the revised limits are longer than NOAA limits
        beforeEach(() => {
            tanksService.tanks[0].o2 = 32;
        });

        it('Revised 2025 limits change the CNS and daily CNS', () => {
            planner.calculate(1);
            const noaaCns = dive.cns;
            const noaaDailyCns = dive.dailyCns;

            optionsService.useCnsRevised2025();
            planner.calculate(1);

            expect(noaaCns).toBeCloseTo(6.532520, 6);
            expect(noaaDailyCns).toBeCloseTo(5.750282, 6);
            expect(dive.cns).toBeCloseTo(5.326348, 6);
            expect(dive.dailyCns).toBeCloseTo(5.358978, 6);
        });
    });

    describe('CNS of repetitive dives', () => {
        const surfaceInterval = Time.oneMinute * 30;
        let schedules: DiveSchedules;

        beforeEach(() => {
            schedules = TestBed.inject(DiveSchedules);
            schedules.add();
            schedules.add();
        });

        const calculateAll = () => {
            planner.calculate(1);
            planner.calculate(2);
            planner.calculate(3);
        };

        // added dives have the same default profile, so they only differ by the previous dives
        it('First dive of the day ignores previous dive', () => {
            schedules.dives[1].surfaceInterval = Number.POSITIVE_INFINITY;
            schedules.dives[2].surfaceInterval = Number.POSITIVE_INFINITY;
            calculateAll();
            const results = schedules.dives.map(d => d.diveResult);
            expect(results[1].cns).toBeCloseTo(2.867261, 6);
            expect(results[1].dailyCns).toBeCloseTo(2.958388, 6);
            expect(results[2].cns).toBeCloseTo(2.867261, 6);
            expect(results[2].dailyCns).toBeCloseTo(2.958388, 6);
        });

        it('Adds residual CNS of previous dive', () => {
            schedules.dives[1].surfaceInterval = surfaceInterval;
            schedules.dives[2].surfaceInterval = surfaceInterval;
            calculateAll();

            const results = schedules.dives.map(d => d.diveResult);
            expect(results[1].cns).toBeCloseTo(5.191668, 6);
            expect(results[2].cns).toBeCloseTo(6.987890, 6);
        });

        it('Sums daily CNS of 3 dives within 24 hours', () => {
            schedules.dives[1].surfaceInterval = surfaceInterval;
            schedules.dives[2].surfaceInterval = surfaceInterval;
            calculateAll();

            const lastDive = schedules.dives[2].diveResult;
            expect(lastDive.dailyCns).toBeCloseTo(8.964792, 6);
            expect(lastDive.cnsWarningLevel).toBeCloseTo(8.964792, 6);
        });
    });

    describe('Imperial units are used', () => {
        it('Stops reflect units', inject([UnitConversion, SettingsNormalizationService],
            (units: UnitConversion, normalization: SettingsNormalizationService) => {
                units.imperialUnits = true;
                normalization.apply();
                // no changes in settings nor profile needed
                tanksService.addTank();
                tanksService.tanks[1].o2 = 50;
                tanksService.addTank();
                tanksService.tanks[2].o2 = 100;
                planner.calculate(1);

                const wayPoints = dive.wayPoints;
                expect(wayPoints[3].endDepth).toBeCloseTo(70, 4); // Ean50 switch
                expect(wayPoints[5].endDepth).toBeCloseTo(20, 4); // O2 switch
            }));
    });


    describe('Successfully calculates 30m for 15 minutes (defaults)', () => {
        beforeEach(calculateDefaultDive);

        it('8 minutes time to surface', () => {
            expect(dive.timeToSurface).toEqual(8);
        });

        it('17 minutes maximum dive time', () => {
            expect(dive.maxTime).toEqual(17);
        });

        it('77 bar rock bottom', () => {
            expect(tanksService.firstTank.tank.reserve).toEqual(77);
        });

        it('117 bar remaining gas', () => {
            expect(tanksService.firstTank.tank.endPressure).toEqual(117);
        });

        it('Consumption by gas is calculated together with tanks', () => {
            const consumedGases = dive.consumedGases;
            expect(consumedGases.length).toEqual(1);
            const air = consumedGases[0];
            const tank = tanksService.firstTank.tank;
            expect(air.total).toBeCloseTo(tank.volume, 6);
            expect(air.reserve).toBeGreaterThan(0);
            expect(dive.notEnoughGasByGas).toBe(false);
        });
    });

    describe('Reserve strategy', () => {
        const calculateWith = (strategy: ReserveStrategy): void => {
            optionsService.reserveStrategy = strategy;
            planner.calculate(1);
        };

        it('All usable hides turn pressure and turn time', () => {
            calculateWith(ReserveStrategy.all);
            expect(dive.needsTurnPressure).toBe(false);
            expect(dive.needsTurnTime).toBe(false);
            expect(tanksService.firstTank.tank.reserve).toEqual(77);
        });

        it('Half usable shows turn pressure and turn time with rock bottom reserve', () => {
            calculateWith(ReserveStrategy.half);
            expect(dive.needsTurnPressure).toBe(true);
            expect(dive.needsTurnTime).toBe(true);
            expect(tanksService.firstTank.tank.reserve).toEqual(77);
        });

        it('Thirds usable adds third of gas above rock bottom to reserve', () => {
            calculateWith(ReserveStrategy.third);
            expect(dive.needsTurnPressure).toBe(true);
            // 77 + (200 - 77) / 3 = 118 bar in ideal gas, the rule is applied to real gas volumes
            expect(tanksService.firstTank.tank.reserve).toEqual(116);
            expect(dive.consumedGases[0].reserve).toBeGreaterThan(0);
        });
    });

    describe('Turn values', () => {
        beforeEach(() => {
            optionsService.reserveStrategy = ReserveStrategy.half;
        });

        it('Turn pressure is hidden for more tanks, turn time stays', () => {
            tanksService.addTank();
            planner.calculate(1);
            expect(dive.needsTurnPressure).toBe(false);
            expect(dive.needsTurnTime).toBe(true);
        });

        it('Turn time is hidden for more than two segments, turn pressure stays', () => {
            depthsService.addSegment();
            planner.calculate(1);
            expect(dive.needsTurnPressure).toBe(true);
            expect(dive.needsTurnTime).toBe(false);
        });

        it('Turn time is hidden, when the second segment ends at the surface', () => {
            depthsService.segments[1].endDepth = 0;
            depthsService.levelChanged();
            planner.calculate(1);
            expect(dive.needsTurnTime).toBe(false);
        });
    });

    describe('Shows Warnings', () => {
        it('60m for 50 minutes maximum depth exceeded', () => {
            depthsService.plannedDepth =60;
            planner.calculate(1);
            const hasEvents = dive.events.length > 0;
            expect(hasEvents).toBeTruthy();
        });

        it('60m for 50 minutes not enough gas', () => {
            depthsService.planDuration = 50;
            planner.calculate(1);
            expect(dive.notEnoughGas).toBeTruthy();
        });
    });

    describe('Updates dive', () => {
        beforeEach(calculateDefaultDive);

        it('Average depth is calculated', () => {
            expect(dive.averageDepth).toBeCloseTo(21.75, 6);
        });

        it('Waypoints are calculated', () => {
            expect(dive.wayPoints.length).toEqual(5);
        });

        it('Start ascent is updated', () => {
            depthsService.applyNdlDuration();
            expect(dive.emergencyAscentStart).toEqual(Time.oneMinute * 12);
        });

        it('Altitude does not affect Ean50 switch in 21 m', () => {
            tanksService.addTank();
            tanksService.tanks[1].o2 = 50;
            // changing altitude changes surface pressure used to convert depths in algorithm
            // in case it would take effect, the switch depth would be 24 m
            optionsService.altitude = 800;
            planner.calculate(1);
            // 4. segment - gas switch
            expect(dive.wayPoints[3].endDepth).toEqual(21);
        });

        describe('Disabled tank', () => {
            beforeEach(() => {
                tanksService.addTank();
                tanksService.tanks[1].o2 = 50;
                tanksService.tanks[1].enabled = false;
                planner.calculate(1);
            });

            it('Is not used as deco gas', () => {
                const usesEan50 = _(dive.wayPoints).some(w => w.gasName === 'EAN50');
                expect(usesEan50).toBe(false);
            });

            it('Has no consumption', () => {
                expect(tanksService.tanks[1].tank.consumed).toEqual(0);
            });

            it('Finishes the calculation', () => {
                expect(dive.running).toBe(false);
            });

            it('Keeps consumption of enabled tank', () => {
                expect(tanksService.tanks[0].tank.consumed).toBeGreaterThan(0);
            });
        });

        it('Max bottom time uses previous dive surface interval',  inject([DiveSchedules],
            (schedules: DiveSchedules) => {
                const firstDive = schedules.dives[0];
                // make some interesting dive
                firstDive.depths.plannedDepth = 40;
                firstDive.depths.planDuration = 20;
                const followingDive = schedules.add();
                followingDive.surfaceInterval = Time.oneMinute * 10;
                planner.calculate(2);
                expect(followingDive.diveResult.maxTime).toEqual(15); // without surface intrval should be 18
            }));
    });

    describe('Errors', () => {
        beforeEach(calculateDefaultDive);

        const createProfileResultDto = (): ProfileResultDto => {
            const events: Event[] = [ Event.createError('') ];
            const profile = CalculatedProfileStatistics.fromStatisticsErrors(depthsService.segments, events);
            const profileDto = DtoSerialization.fromProfile(profile);
            return {
                diveId: 1,
                profile: profileDto
            };
        };

        const expectDiveMarkedAsCalculated = (diveToCheck: DiveResults): void => {
            expect(diveToCheck.diveInfoCalculated).toBeTruthy();
            expect(diveToCheck.calculated).toBeTruthy();
            expect(diveToCheck.profileCalculated).toBeTruthy();
        };

        let noDecoSpy: MockInstance<(data: DiveInfoRequestDto) => DiveInfoResultDto>;
        let consumptionSpy: MockInstance<(data: ConsumptionRequestDto) => ConsumptionResultDto>;

        const spyOnFollowingTasks = (): void => {
            noDecoSpy = vi.spyOn(PlanningTasks, 'diveInfo');
            consumptionSpy = vi.spyOn(PlanningTasks, 'calculateConsumption');
        };

        describe('Profile calculated with errors', () => {
            let wayPointsFinished = false;
            let infoFinished = false;

            beforeEach(() => {
                vi.spyOn(PlanningTasks, 'calculateDecompression')
                    .mockImplementation(() => createProfileResultDto());

                dispatcher.wayPointsCalculated$.subscribe(() => wayPointsFinished = true);
                dispatcher.infoCalculated$.subscribe(() => infoFinished = true);
                spyOnFollowingTasks();
                planner.calculate(1);
            });

            it('Fallback to error state', () => {
                expect(dive.hasErrors).toBeTruthy();
            });

            it('Sets waypoints to empty', () => {
                expect(dive.wayPoints.length).toEqual(0);
            });

            it('Still fires waypoints calculated event', () => {
                expect(wayPointsFinished).toBeTruthy();
            });

            it('Still fires info calculated event', () => {
                expect(infoFinished).toBeTruthy();
            });

            it('Sets all progress properties to true', () => {
                expectDiveMarkedAsCalculated(dive);
            });

            it('Doesn\'t call no deco task', () => {
                expect(noDecoSpy).not.toHaveBeenCalled();
            });

            it('Doesn\'t call consumption task', () => {
                expect(consumptionSpy).not.toHaveBeenCalled();
            });
        });

        describe('Profile task failed', () => {
            let wayPointsFinished = false;
            // serial processing in tests results in wrong behavior, the task is still finished
            const infoFinished: (number | undefined)[] = [];

            beforeEach(() => {
                vi.spyOn(PlanningTasks, 'calculateDecompression')
                    .mockImplementation(() => {
                        throw new Error('Profile failed');
                    });

                dispatcher.wayPointsCalculated$.subscribe(() => wayPointsFinished = true);
                dispatcher.infoCalculated$.subscribe((source) => infoFinished.push(source));
                spyOnFollowingTasks();
                planner.calculate(1);
            });

            it('Still finishes waypoints calculated event', () => {
                expect(wayPointsFinished).toBeTruthy();
            });

            it('Still finishes info calculated event', () => {
                expect(infoFinished[0]).toBeUndefined();
            });

            it('Sets calculation to failed', () => {
                expectDiveMarkedAsCalculated(dive);
            });

            it('Skips no deco task', () => {
                expect(noDecoSpy).not.toHaveBeenCalled();
            });

            it('Skips consumption task', () => {
                expect(consumptionSpy).not.toHaveBeenCalled();
            });
        });

        describe('DiveInfo task failed', () => {
            // serial processing in tests results in wrong behavior, the task is still finished
            const infoFinished: (number | undefined)[] = [];

            beforeEach(() => {
                vi.spyOn(PlanningTasks, 'diveInfo')
                    .mockImplementation(() => {
                        throw new Error('No deco failed');
                    });

                dispatcher.infoCalculated$.subscribe((source) => infoFinished.push(source));
                planner.calculate(1);
            });

            it('Still ends info calculated event', () => {
                expect(infoFinished[0]).toBeUndefined();
            });

            it('Sets calculation to resolved failed', () => {
                expectDiveMarkedAsCalculated(dive);
            });
        });

        describe('Consumption task failed', () => {
            let infoFinished: number | undefined = -1; // unknown id

            beforeEach(() => {
                vi.spyOn(PlanningTasks, 'calculateConsumption')
                    .mockImplementation(() => {
                        throw new Error('Consumption failed');
                    });

                dispatcher.infoCalculated$.subscribe((source) => infoFinished = source);
                planner.calculate(1);
            });

            it('Still ends calculated event', () => {
                expect(infoFinished).toBeUndefined();
            });

            it('Sets consumption to resolved failed', () => {
                expectDiveMarkedAsCalculated(dive);
            });
        });

        describe('Handles unknown dive Id (removed dive)', () => {
            const unknownDiveId = 5;
            let diveCalculated = false;

            beforeEach(() => {
                dispatcher.infoCalculated$.subscribe(() => diveCalculated = true);
                diveCalculated = false;
            });

            it('skips calculate', () => {
                const calculateDecoSpy = vi.spyOn(PlanningTasks, 'calculateDecompression');

                planner.calculate(unknownDiveId);
                expect(calculateDecoSpy).toHaveBeenCalledTimes(0);
                expect(diveCalculated).toBeFalsy();
            });

            it('interrupts calculation processing calculated profile', () => {
                const calculateConsumptionSpy = vi.spyOn(PlanningTasks, 'calculateConsumption');

                const calculateInfoSpy = vi.spyOn(PlanningTasks, 'diveInfo');

                vi.spyOn(PlanningTasks, 'calculateDecompression')
                    .mockImplementation(() => ({
                        diveId: unknownDiveId,
                        profile: {
                            segments: [],
                            ceilings: [],
                            finalTissues: [],
                            tissues: [],
                            tissueOverPressures: CalculatedProfile.emptyTissueOverPressures,
                            errors: []
                        },
                        events: []
                    }));

                planner.calculate(1);
                expect(calculateConsumptionSpy).toHaveBeenCalledTimes(0);
                expect(calculateInfoSpy).toHaveBeenCalledTimes(0);
                expect(diveCalculated).toBeFalsy();
            });

            it('does not apply consumption result', () => {
                vi.spyOn(PlanningTasks, 'calculateConsumption')
                    .mockImplementation(() => ({
                        diveId: unknownDiveId,
                        maxTime: 0,
                        timeToSurface: 0,
                        tanks: [],
                        gases: [],
                        emergencyAscent: []
                    }));

                expect( () => planner.calculate(1)).not.toThrow();
                expect(diveCalculated).toBeFalsy();
            });

            it('does not apply dive info result', () => {
                vi.spyOn(PlanningTasks, 'diveInfo')
                    .mockImplementation(() => ({
                        diveId: unknownDiveId,
                        noDeco: 0,
                        otu: 0,
                        cns: 0,
                        dailyCns: 0,
                        cnsExposures: [],
                        density: {
                            gas: {
                                fO2: 0,
                                fHe: 0
                            },
                            depth: 0,
                            density: 0,
                        },
                        averageDepth: 0,
                        events: [],
                        surfaceGradient: 0,
                        offgasingStartTime: 0,
                        offgasingStartDepth: 0,
                        ceilings: [],
                        tissues: new Float64Array(0),
                        tissueOverPressures: []
                    }));

                expect( () => planner.calculate(1)).not.toThrow();
                expect(diveCalculated).toBeFalsy();
            });
        });
    });

    describe('App settings are applied', () => {
        let diveInfoSpy: MockInstance<(data: DiveInfoRequestDto) => DiveInfoResultDto>;

        beforeEach(() => {
            const appSettings = TestBed.inject(ApplicationSettingsService);
            appSettings.maxGasDensity = 6;
            appSettings.primaryTankReserve = 99;
            appSettings.stageTankReserve = 88;
            tanksService.addTank();
            depthsService.planDuration = 20; // enforce small deco, but don't hurt the second tank reserve
            appSettings.noDecoIgnored = true;

            diveInfoSpy = vi.spyOn(PlanningTasks, 'diveInfo');
            planner.calculate(1);
        });

        it('Uses gas density', () => {
            expect(diveInfoSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventOptions: expect.objectContaining({ maxDensity: 6 }) as unknown
                })
            );
        });

        it('Uses primary and secondary tank reserve', () => {
            expect(tanksService.tankData[0].reserve).toEqual(100);
            expect(tanksService.tankData[1].reserve).toEqual(89);
        });

        it('Filters events', () => {
            expect(_(dive.events).some(e => e.isNoDeco)).toBeFalsy();
        });

        it('Keeps all algorithm events for the dive computer', () => {
            expect(dive.algorithmEvents.some(e => e.type === EventType.noDecoEnd)).toBe(true);
        });
    });

    describe('Custom rock bottom time', () => {
        let customTime: number;

        beforeEach(() => {
            depthsService.addSegment();
            depthsService.levels[2].endDepth = 20;
            depthsService.levelChanged();
            customTime = depthsService.rockBottomMaxTime;
            depthsService.rockBottomTime = customTime;
        });

        it('Extended view starts emergency ascent at custom time', () => {
            TestBed.inject(ViewSwitchService).isComplex = true;
            planner.calculate(1);
            expect(dive.emergencyAscentStart).toEqual(customTime);
            expect(dive.emergencyAscent[0].startDepth).toEqual(20);
            expect(dive.emergencyAscent[0].startTime).toEqual(customTime);
        });

        it('Extended view sends custom time to consumption', () => {
            TestBed.inject(ViewSwitchService).isComplex = true;
            const spy = vi.spyOn(PlanningTasks, 'calculateConsumption');
            planner.calculate(1);
            expect(spy).toHaveBeenCalledWith(expect.objectContaining({ rockBottomTime: customTime }));
        });

        it('Extended view calculates max bottom time from the deepest point', () => {
            TestBed.inject(ViewSwitchService).isComplex = true;
            depthsService.rockBottomTime = 0;
            planner.calculate(1);
            const defaultMax = dive.maxTime;
            depthsService.rockBottomTime = customTime;
            planner.calculate(1);
            // custom time would never limit the search, because the reserve doesn't grow with the extended bottom time
            expect(dive.maxTime).toEqual(defaultMax);
        });

        it('Simple view ignores custom time', () => {
            planner.calculate(1);
            expect(dive.emergencyAscentStart).toEqual(depthsService.startAscentTime);
        });
    });

    describe('Deco stop distance is applied', () => {

        it('applies 5 m stop interval when decoStopDistance = 5 m', () => {
            depthsService.planDuration = 40;
            optionsService.getOptions().decoStopDistance = 5;
            planner.calculate(1);

            const wayDepths = dive.wayPoints.map(p => p.endDepth);
            const emerDepths = dive.emergencyAscent.map(p => p.endDepth);

            const expectedWayDepths = [30, 30, 15, 15, 10, 10, 5, 5, 3, 3, 0];
            const expectedEmerDepths = [30, 15, 15, 10, 10, 5, 5, 3, 3, 0];

            expect(wayDepths).toEqual(expectedWayDepths);
            expect(emerDepths).toEqual(expectedEmerDepths);
        });
    });

    describe('Calculated dive for the dive computer', () => {
        beforeEach(calculateDefaultDive);

        it('Keeps calculated profile in meters', () => {
            expect(dive.profile.length).toEqual(dive.wayPoints.length);
            expect(dive.profile[0].endDepth).toEqual(30);
        });

        it('Keeps algorithm events', () => {
            expect(dive.algorithmEvents.length).toBeGreaterThanOrEqual(dive.events.length);
        });
    });

    describe('Dive facts', () => {
        beforeEach(calculateDefaultDive);

        it('certification check uses max depth of calculated profile', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                appSettings.certificationLimits = { maxDepth: 20 };
                planner.calculate(1);
                expect(dive.certificationViolations).toEqual([{ kind: ViolationKind.maxDepth, limit: 20, actual: 30 }]);
            }));

        it('are not calculated by the dive info worker', () => {
            const diveInfoSpy = vi.spyOn(PlanningTasks, 'diveInfo');
            planner.calculate(1);
            const lastResult = diveInfoSpy.mock.results[diveInfoSpy.mock.results.length - 1];
            expect(lastResult.value).not.toHaveProperty('diveFacts');
        });

        it('certification check uses deco time of deco dive', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                appSettings.certificationLimits = { maxDecoTime: 1 };
                depthsService.plannedDepth = 40;
                depthsService.planDuration = 30;
                planner.calculate(1);
                const violation = dive.certificationViolations[0];
                expect(violation.kind).toBe(ViolationKind.maxDecoTime);
                expect(violation.actual).toBeGreaterThan(1);
            }));
    });

    describe('Certification check', () => {
        it('warns when plan exceeds certification limits', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                appSettings.certificationLimits = { maxDepth: 18 };
                planner.calculate(1);
                expect(dive.certificationViolations[0].kind).toBe(ViolationKind.maxDepth);
            }));

        it('no warning without certification limits', () => {
            planner.calculate(1);
            expect(dive.hasCertificationViolations).toBe(false);
        });

        it('warning is removed after limits are relaxed and dive recalculated', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                appSettings.certificationLimits = { maxDepth: 18 };
                planner.calculate(1);
                appSettings.certificationLimits = {};
                planner.calculate(1);
                expect(dive.hasCertificationViolations).toBe(false);
            }));
    });
});
