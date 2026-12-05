import _ from 'lodash';
import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { UnitConversion } from './UnitConversion';
import { DiveSchedule, DiveSchedules } from './dive.schedules';
import { ReloadDispatcher } from './reloadDispatcher';
import { CircuitNames } from './circuit-names.service';
import { useEnglishCircuitNames } from './circuit-names.testing';
import { provideTestTranslate } from '../../testing/translate-testing.helpers';
import { CircuitType, HighestDensity, ProfileTissues, Tank, Time } from 'scuba-physics';
import { beforeEach, describe, expect, it } from 'vitest';

describe('Scheduled dives', () => {
    let sut: DiveSchedules;
    let circuitNames: CircuitNames;

    const createSut = (): DiveSchedules => {
        sut = new DiveSchedules(new UnitConversion(), new ReloadDispatcher(), circuitNames);
        return sut;
    };

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [provideTestTranslate()] });
        useEnglishCircuitNames(TestBed.inject(TranslateService));
        circuitNames = TestBed.inject(CircuitNames);
        sut = createSut();
        sut.add();
    });

    it('Has default dive', () => {
        const emptySut = createSut();
        expect(emptySut.length).toEqual(1);
    });

    it('First dive is never repetitive with surface interval POSITIVE_INFINITY', () => {
        const emptySut = createSut();
        emptySut.selected.surfaceInterval = Time.oneMinute * 30;
        expect(emptySut.selected.surfaceInterval).toEqual(Number.POSITIVE_INFINITY);
    });

    it('Dive title respects imperial units setting', () => {
        const units = new UnitConversion();
        units.imperialUnits = true;
        const dive = new DiveSchedule(0, units, new ReloadDispatcher(), circuitNames);
        expect(dive.title).toEqual('1. OC 100 ft, 12 min');
    });

    it('Dive title contains the circuit', () => {
        const dive = sut.dives[1];
        dive.optionsService.circuit = CircuitType.mccr;
        dive.depths.plannedDepth = 40;
        dive.depths.planDuration = 25;
        expect(dive.circuit).toBe(CircuitType.mccr);
        expect(dive.circuitName).toBe('mCCR');
        expect(dive.title).toEqual('2. mCCR 40 m, 25 min');
    });

    it('Dive title follows circuit switch', () => {
        const dive = sut.dives[1];
        dive.optionsService.circuit = CircuitType.eccr;
        expect(dive.title).toEqual('2. eCCR 30 m, 12 min');
        dive.optionsService.circuit = CircuitType.oc;
        expect(dive.title).toEqual('2. OC 30 m, 12 min');
    });

    describe('Selected dive', () => {
        it('Is first by default', () => {
            const emptySut = createSut();
            expect(emptySut.selected).toBe(emptySut.dives[0]);
        });

        it('sets first after remove', () => {
            sut.add();
            sut.selected = sut.dives[2];
            sut.remove(sut.dives[0]);
            expect(sut.selected).toEqual(sut.dives[0]);
        });

        it('sets last after add', () => {
            sut.add();
            const last = sut.dives[sut.length - 1];
            expect(sut.selected).toEqual(last);
        });

        it('Does not change selected if not in current list', () => {
            const toBeSelected = new DiveSchedule(0, new UnitConversion(), new ReloadDispatcher(), circuitNames);
            sut.selected = toBeSelected;
            expect(sut.selected).not.toBe(toBeSelected);
        });
    });

    describe('Added dive', () => {
        it('is added to the list', () => {
            expect(sut.length).toEqual(2);
        });

        it('is added as First dive', () => {
            expect(sut.dives[1].surfaceInterval).toEqual(Number.POSITIVE_INFINITY);
        });

        it('has title', () => {
            // this means it has depths and time configured
            expect(sut.dives[1].title).toEqual('2. OC 30 m, 12 min');
        });

        it('Assigns dive number', () => {
            expect(sut.dives[1].id).toEqual(2);
        });

        it('Rounds depth to one decimal', () => {
            sut.dives[1].depths.plannedDepth = 31.287;
            expect(sut.dives[1].title).toEqual('2. OC 31.3 m, 12 min');
        });

        it('Rounds duration to one decimal', () => {
            sut.dives[1].depths.planDuration = 12.3456;
            expect(sut.dives[1].title).toEqual('2. OC 30 m, 12.3 min');
        });
    });

    describe('Rebreather and bailout tanks', () => {
        let dive: DiveSchedule;

        beforeEach(() => {
            dive = sut.dives[0];
            dive.tanksService.loadFrom([new Tank(12, 200, 21), new Tank(3, 200, 100), new Tank(11, 200, 50)]);
        });

        it('open circuit has no groups', () => {
            expect(dive.rebreatherTanks).toEqual([]);
            expect(dive.bailoutTanks).toEqual([]);
        });

        it('closed circuit uses diluent and oxygen, the rest is bailout', () => {
            dive.optionsService.circuit = CircuitType.eccr;
            const tanks = dive.tanksService.tanks;
            expect(dive.rebreatherTanks).toEqual([tanks[0], tanks[1]]);
            expect(dive.bailoutTanks).toEqual([tanks[2]]);
        });

        it('pSCR uses supply tanks assigned to depth levels, the rest is bailout', () => {
            dive.optionsService.circuit = CircuitType.pscr;
            const tanks = dive.tanksService.tanks;
            dive.depths.assignTank(dive.depths.levels[0], tanks[0]);
            dive.depths.assignTank(dive.depths.levels[1], tanks[2]);
            expect(dive.rebreatherTanks).toEqual([tanks[0], tanks[2]]);
            expect(dive.bailoutTanks).toEqual([tanks[1]]);
        });

        it('disabled tank is not bailout', () => {
            dive.optionsService.circuit = CircuitType.eccr;
            const tanks = dive.tanksService.tanks;
            tanks[2].enabled = false;
            expect(dive.bailoutTanks).toEqual([]);
        });
    });

    describe('Disable tank', () => {
        let dive: DiveSchedule;

        beforeEach(() => {
            dive = sut.dives[0];
            dive.tanksService.loadFrom([new Tank(12, 200, 21), new Tank(3, 200, 100), new Tank(11, 200, 50)]);
        });

        it('unused tank can be disabled', () => {
            expect(dive.canDisableTank(dive.tanksService.tanks[2])).toBe(true);
        });

        it('tank used in depths can`t be disabled', () => {
            const used = dive.tanksService.tanks[2];
            dive.depths.assignTank(dive.depths.levels[1], used);
            expect(dive.canDisableTank(used)).toBe(false);
        });

        it('closed circuit oxygen can`t be disabled', () => {
            dive.optionsService.circuit = CircuitType.mccr;
            expect(dive.canDisableTank(dive.tanksService.tanks[1])).toBe(false);
        });
    });

    describe('Remove dive', () => {
        let second: DiveSchedule;

        beforeEach(() => {
            sut.add();
            second = sut.dives[1];
            sut.remove(second);
        });

        it('items are reduced', () => {
            expect(sut.length).toEqual(2);
        });

        it('removed is no longer in the list', () => {
            expect(sut.dives.includes(second)).toBeFalsy();
        });

        it('Does not allow remove last item', () => {
            sut.remove(sut.dives[0]);
            sut.remove(sut.dives[0]);
            sut.remove(sut.dives[0]);
            expect(sut.length).toEqual(1);
        });

        it('Updates ids', () => {
            sut.add();
            sut.remove(sut.dives[1]);
            expect(sut.dives[1].id).toEqual(2);
        });
    });

    describe('Previous dive tissues', () => {
        const schedules: DiveSchedules = createSut();
        const loadedTissues = ProfileTissues.createAtSurface();
        schedules.dives[0].diveResult.updateProfile([], loadedTissues, []);

        const repetitive = schedules.add();
        repetitive.surfaceInterval = Time.oneHour;
        repetitive.diveResult.updateProfile([], ProfileTissues.createAtSurface(), []);

        schedules.add();

        const defaultTissues = ProfileTissues.createAtSurface(0);

        it('First dive returns empty tissues', () => {
            const tissues = schedules.previousDiveTissues(1);
            expect(tissues).toEqual(defaultTissues);
        });

        it('Repetitive dive returns previous dive tissues', () => {
            const tissues = schedules.previousDiveTissues(2);
            expect(tissues).toEqual(loadedTissues);
        });

        it('Non repetitive dive returns empty tissues', () => {
            const tissues = schedules.previousDiveTissues(3);
            expect(tissues).toEqual(defaultTissues);
        });

        it('Non existing dive returns empty tissues', () => {
            const tissues = schedules.previousDiveTissues(5);
            expect(tissues).toEqual(defaultTissues);
        });
    });

    describe('Previous dive tissues at altitude', () => {
        it('First dive returns tissues saturated at its altitude', () => {
            const units = new UnitConversion();
            const altitudeSut = new DiveSchedules(units, new ReloadDispatcher(), circuitNames);
            altitudeSut.dives[0].optionsService.altitude = 1000;

            const tissues = altitudeSut.previousDiveTissues(1);

            expect(tissues).toEqual(ProfileTissues.createAtSurface(1000));
        });

        it('First dive in imperial units returns tissues saturated at its altitude in meters', () => {
            const units = new UnitConversion();
            units.imperialUnits = true;
            const altitudeSut = new DiveSchedules(units, new ReloadDispatcher(), circuitNames);
            const options = altitudeSut.dives[0].optionsService;
            options.altitude = 3000; // feet

            const tissues = altitudeSut.previousDiveTissues(1);

            expect(tissues).toEqual(ProfileTissues.createAtSurface(options.getOptions().altitude));
        });
    });

    describe('Calculating', () => {
        it('Marks Still running also all following repetitive dives', async () => {
            sut = createSut();
            sut.add();
            const third = sut.add();
            third.surfaceInterval = Time.oneHour;
            sut.add();

            sut.dives.forEach(d => {
                // irrelevant values only to be able mark the dive calculated
                d.diveResult.updateProfile([], ProfileTissues.createAtSurface(0), []);
                d.diveResult.updateConsumption(0, 0, 0, 0, 0, false, false, []);
                d.diveResult.updateDiveInfo(0, false, 0, 0, 0, 0, 0, 0, 0, HighestDensity.createDefault(), [], [], [], 0, [], []);
            });

            sut.markStart(2);

            await new Promise(resolve => setTimeout(resolve, 500));
            const states = _(sut.dives).map(d => d.diveResult.calculated).value();
            expect(states).toEqual([ true, false, false, true ]);
        });
    });
});
