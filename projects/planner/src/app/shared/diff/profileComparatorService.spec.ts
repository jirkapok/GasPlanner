import { beforeEach, describe, expect, it, MockInstance, vi } from 'vitest';
import { inject, TestBed } from '@angular/core/testing';
import { DiveSchedules } from '../dive.schedules';
import { ProfileComparatorService } from './profileComparatorService';
import { ReloadDispatcher } from '../reloadDispatcher';
import { UnitConversion } from '../UnitConversion';
import {
    ConsumptionByMix, HighestDensity,
    IConsumedMix, ProfileTissues, Segment,
    StandardGases, Tank, TissueOverPressures
} from 'scuba-physics';
import { WayPoint } from '../wayPoint';
import { PlannerService } from '../planner.service';
import { ViewSwitchService } from '../viewSwitchService';
import { ApplicationSettingsService } from '../ApplicationSettings';
import { WorkersFactoryCommon } from '../serial.workers.factory';
import { provideTestTranslate } from '../../../testing/translate-testing.helpers';

describe('ProfileComparatorService', () => {
    const irrelevantTissues = ProfileTissues.createAtSurface(0);
    let sut: ProfileComparatorService;
    let schedules: DiveSchedules;

    const setDiveDurations = (durationA: number, durationB: number): void => {
        schedules.add();
        sut.selectProfile(1);

        const units = TestBed.inject(UnitConversion);
        schedules.dives[0].diveResult.updateProfile([
            WayPoint.fromSegment(units, new Segment(0, 0, StandardGases.air, durationA))
        ], irrelevantTissues, []);
        schedules.dives[1].diveResult.updateProfile([
            WayPoint.fromSegment(units, new Segment(0, 0, StandardGases.air, durationB))
        ], irrelevantTissues, []);
    };

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            declarations: [],
            imports: [],
            providers: [
                provideTestTranslate(),
                ProfileComparatorService, UnitConversion,
                ReloadDispatcher, DiveSchedules,
                PlannerService, ViewSwitchService,
                ApplicationSettingsService, WorkersFactoryCommon
            ]
        }).compileComponents();
    });

    beforeEach(() => {
        sut = TestBed.inject(ProfileComparatorService);
        schedules = TestBed.inject(DiveSchedules);
    });

    it('Only 1 dive compares with it self', () => {
        expect(sut.profileAIndex).toEqual(0);
        expect(sut.profileBIndex).toEqual(0);
    });

    it('Two dives compares first two dives', () => {
        schedules.add();
        const newSut = new ProfileComparatorService(schedules, new ReloadDispatcher());
        expect(newSut.profileAIndex).toEqual(0);
        expect(newSut.profileBIndex).toEqual(1);
    });

    it('Has only one profile', () => {
        expect(sut.hasTwoProfiles).toBeFalsy();
    });

    it('Has two profiles', () => {
        schedules.add();
        expect(sut.hasTwoProfiles).toBeTruthy();
    });

    it('Total duration of one dive', inject([UnitConversion], (units: UnitConversion) => {
        schedules.selected.diveResult.updateProfile([
            WayPoint.fromSegment(units, new Segment(0,0, StandardGases.air, 600))
        ], irrelevantTissues, []);

        expect(sut.totalDuration).toEqual(600);
    }));

    it('Total duration Profile B dive', inject([UnitConversion], (units: UnitConversion) => {
        schedules.add();
        schedules.dives[0].diveResult.updateProfile([
            WayPoint.fromSegment(units, new Segment(0,0, StandardGases.air, 500))
        ], irrelevantTissues, []);

        schedules.dives[1].diveResult.updateProfile([
            WayPoint.fromSegment(units, new Segment(0,0, StandardGases.air, 700))
        ], irrelevantTissues, []);

        sut.selectProfile(1);

        expect(sut.totalDuration).toEqual(700);
    }));

    describe('Tanks combined consumption', () => {
        let combineMethod: MockInstance<(tanks: Tank[]) => IConsumedMix[]>;

        beforeEach(() => {
            schedules.add();
            schedules.dives[0].tanksService.tankData[0].consumed = 50;
            schedules.dives[1].tanksService.tankData[0].consumed = 100;
            sut.selectProfile(1);
            combineMethod = vi.spyOn(ConsumptionByMix, 'combine');
        });

        it('profileACombinedTanks call combined consumption for Profile A', () => {
            expect(sut.profileAConsumed).toBeDefined();
            expect(combineMethod).toHaveBeenCalledWith(sut.profileA.tanksService.tankData);
        });

        it('profileBCombinedTanks call combined consumption for Profile B', () => {
            expect(sut.profileBConsumed).toBeDefined();
            expect(combineMethod).toHaveBeenCalledWith(sut.profileB.tanksService.tankData);
        });

        it('excludes disabled tanks of Profile A', () => {
            const tanks = sut.profileA.tanksService;
            tanks.addTank();
            tanks.setEnabled(tanks.tanks[1], false);
            expect(sut.profileAConsumed).toBeDefined();
            expect(combineMethod).toHaveBeenCalledWith([tanks.tanks[0].algorithmTank]);
        });

        it('excludes disabled tanks of Profile B', () => {
            const tanks = sut.profileB.tanksService;
            tanks.addTank();
            tanks.setEnabled(tanks.tanks[1], false);
            expect(sut.profileBConsumed).toBeDefined();
            expect(combineMethod).toHaveBeenCalledWith([tanks.tanks[0].algorithmTank]);
        });
    });

    describe('Handles only calculated profiles', () => {
        it('By default Not calculated profiles', () => {
            expect(sut.profilesCalculated).toBeFalsy();
        });

        it('Dive profiles are already calculated', () => {
            sut.profileAResults.updateProfile([], irrelevantTissues, []);
            sut.profileBResults.updateProfile([], irrelevantTissues, []);
            expect(sut.profilesCalculated).toBeTruthy();
        });

        it('Dive results are already calculated', () => {
            sut.profileAResults.updateConsumption(0, 0, 0, 0, 0, false, false, []);
            sut.profileAResults.updateDiveInfo(0, false, 0, 0, 0, 0, 0, 0, 0, HighestDensity.createDefault(), [], [], [], 0, [], []);
            sut.profileBResults.updateConsumption(0, 0, 0, 0, 0, false, false, []);
            sut.profileBResults.updateDiveInfo(0, false, 0, 0, 0, 0, 0, 0, 0, HighestDensity.createDefault(), [], [], [], 0, [], []);
            expect(sut.bothResultsCalculated).toBeTruthy();
        });

        it('Consumption are already calculated', () => {
            sut.profileAResults.updateConsumption(0, 0, 0, 0, 0, false, false, []);
            sut.profileBResults.updateConsumption(0, 0, 0, 0, 0, false, false, []);
            expect(sut.showConsumption).toBeTruthy();
        });
    });

    describe('Select new profile', () => {
        const expectedA = 2;
        const expectedB = 1;
        let eventNoticedTimes = 0;

        beforeEach(() => {
            schedules.add();
            schedules.add();

            eventNoticedTimes = 0;
            sut.selectionChanged$.subscribe(() => eventNoticedTimes++);
            sut.selectProfile(expectedA);
            sut.selectProfile(expectedB);
        });

        it('Selects Profile', () => {
            expect(sut.profileAIndex).toEqual(expectedA);
            expect(sut.profileBIndex).toEqual(expectedB);
        });

        it('Selection change event received', () => {
            expect(eventNoticedTimes).toEqual(2);
        });

        it('Switch already selected profiles', () => {
            sut.selectProfile(expectedB);

            expect(sut.profileAIndex).toEqual(expectedB);
            expect(sut.profileBIndex).toEqual(expectedA);
        });

        it('Remove selected profile A resets selection to first profile', () => {
            const added = schedules.add();
            sut.selectProfile(added.index -1);
            sut.selectProfile(added.index);
            schedules.remove(added);
            schedules.remove(schedules.dives[2]);

            expect(sut.profileAIndex).toEqual(0);
            expect(sut.profileBIndex).toEqual(0);
        });
    });

    it('Tissue saturation Both have the same amount of samples', () => {
        schedules.add();
        schedules.dives[1].depths.planDuration = 14;
        sut.selectProfile(1);
        const planner = TestBed.inject(PlannerService);
        // needed to get the final over pressures
        planner.calculate(1);
        planner.calculate(2);

        const rests = sut.restIntervals(0);
        const endA = sut.profileAResults.totalDuration + rests.profileA;
        const endB = sut.profileBResults.totalDuration + rests.profileB;
        expect(endA).toEqual(endB);
    });

    describe('Offsets', () => {
        it('Returns correct offsets when alignByEnd is false on differing dives', () => {
            setDiveDurations(500, 700);

            expect(sut.profileATimeOffset).toEqual(0);
            expect(sut.profileBTimeOffset).toEqual(0);
        });

        it('Returns correct offsets when A is shorter and alignByEnd is true', () => {
            setDiveDurations(500, 700);

            sut.alignByEnd = true;

            expect(sut.profileATimeOffset).toEqual(200);
            expect(sut.profileBTimeOffset).toEqual(0);
        });

        it('Returns correct offsets when B is shorter and alignByEnd is true', () => {
            setDiveDurations(700, 500);

            sut.alignByEnd = true;

            expect(sut.profileATimeOffset).toEqual(0);
            expect(sut.profileBTimeOffset).toEqual(200);
        });

        it('Returns correct offset after alignByEnd is toggled twice for differing dives', () => {
            setDiveDurations(500, 700);

            sut.alignByEnd = true;
            expect(sut.profileATimeOffset).toEqual(200);
            expect(sut.profileBTimeOffset).toEqual(0);

            sut.alignByEnd = false;
            expect(sut.profileATimeOffset).toEqual(0);
            expect(sut.profileBTimeOffset).toEqual(0);
        });
    });

    describe('Rest intervals', () => {
        it('Start aligned adds duration difference to shorter dive B', () => {
            setDiveDurations(700, 500);

            expect(sut.restIntervals(600)).toEqual({ profileA: 600, profileB: 800 });
        });

        it('Start aligned adds duration difference to shorter dive A', () => {
            setDiveDurations(500, 700);

            expect(sut.restIntervals(600)).toEqual({ profileA: 800, profileB: 600 });
        });

        it('Start aligned keeps rest interval for dives of equal duration', () => {
            setDiveDurations(500, 500);

            expect(sut.restIntervals(600)).toEqual({ profileA: 600, profileB: 600 });
        });

        it('End aligned uses rest interval for both dives', () => {
            setDiveDurations(700, 500);
            sut.alignByEnd = true;

            expect(sut.restIntervals(600)).toEqual({ profileA: 600, profileB: 600 });
        });
    });

    describe('Align over pressures', () => {
        const row = (value: number): TissueOverPressures => new Array<number>(16).fill(value) as TissueOverPressures;
        const emptyRow = new Array<null>(16).fill(null);

        it('Start aligned returns both profiles unchanged', () => {
            const aligned = sut.alignOverPressures([row(1), row(2)], [row(3)]);

            expect(aligned).toEqual({ profileAOverPressures: [row(1), row(2)], profileBOverPressures: [row(3)] });
        });

        it('End aligned pads shorter profile B at start', () => {
            setDiveDurations(700, 500);
            sut.alignByEnd = true;

            const aligned = sut.alignOverPressures([row(1), row(2)], [row(3)]);

            expect(aligned).toEqual({ profileAOverPressures: [row(1), row(2)], profileBOverPressures: [emptyRow, row(3)] });
        });

        it('End aligned pads shorter profile A at start', () => {
            setDiveDurations(500, 700);
            sut.alignByEnd = true;

            const aligned = sut.alignOverPressures([row(1)], [row(2), row(3)]);

            expect(aligned).toEqual({ profileAOverPressures: [emptyRow, row(1)], profileBOverPressures: [row(2), row(3)] });
        });
    });

    it('Emits on selectionChanged$ when alignByEnd is set', () => {
        let emitted = false;
        sut.selectionChanged$.subscribe(() => emitted = true);

        sut.alignByEnd = true;

        expect(emitted).toEqual(true);
    });

    it('Replaces difference array after info calculated', () => {
        const planner = TestBed.inject(PlannerService);
        planner.calculate(1);
        const before = sut.difference;

        planner.calculate(1);

        expect(sut.difference.length).toBeGreaterThan(0);
        expect(sut.difference).not.toBe(before);
    });
});
