import { MockInstance } from 'vitest';
import { computed } from '@angular/core';
import { UnitConversion } from './UnitConversion';
import { TanksService } from './tanks.service';
import { DepthsService } from './depths.service';
import { inject, TestBed } from '@angular/core/testing';
import { OptionsService } from './options.service';
import { DiveResults } from './diveresults';
import { ReloadDispatcher } from './reloadDispatcher';
import { DiveSchedules } from './dive.schedules';
import { HighestDensity } from 'scuba-physics';

describe('Depths service', () => {
    let depthService: DepthsService;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            declarations: [],
            imports: [],
            providers: [
                UnitConversion, OptionsService,
                DepthsService, TanksService,
                DiveResults, ReloadDispatcher,
                DiveSchedules
            ]
        }).compileComponents();

        depthService = TestBed.inject(DepthsService);
    });

    describe('When NOT yet calculated', () => {
        // this value is used as minimum for simple profiles to be able descent
        // with default speed to default depth 30m.
        const descentOnly = 1.7;

        it('Max bottom time is NOT applied', () => {
            depthService.applyMaxDuration();
            expect(depthService.planDuration).toBe(descentOnly);
        });

        // Plan needs to be already calculated because NDL is needed
        it('No deco limit is NOT applied', () => {
            depthService.applyNdlDuration();
            expect(depthService.planDuration).toBe(descentOnly);
        });
    });

    describe('Apply plan limits', () => {
        const expectedDuration = 18;
        const expectedNdl = 12;
        beforeEach(() => {
            const diveResults = TestBed.inject(DiveResults);
            diveResults.updateDiveInfo(expectedNdl, false, 0,0,0,0,0,0,0, HighestDensity.createDefault(), [], [], [], 0, [], []);
            diveResults.updateConsumption(expectedDuration, 0,0,0,0, false, false, []);
        });

        describe('When Calculated', () => {
            it('Max bottom time is applied', () => {
                depthService.applyMaxDuration();
                expect(depthService.planDuration).toBe(expectedDuration);
            });

            it('No deco limit is applied', () => {
                depthService.applyNdlDuration();
                expect(depthService.planDuration).toBe(expectedNdl);
            });
        });
    });

    describe('Tracking', () => {
        it('tracks planned depth', () => {
            const tracked = computed(() => depthService.plannedDepth);
            expect(tracked()).toBe(30);

            depthService.plannedDepth = 40;

            expect(tracked()).toBe(40);
        });

        it('tracks level edited in place', () => {
            depthService.addSegment();
            const tracked = computed(() => depthService.levels[1].endDepth);
            tracked();

            depthService.levels[1].endDepth = 25;
            depthService.levelChanged();

            expect(tracked()).toBe(25);
        });
    });

    describe('Rock bottom time', () => {
        it('Default is deepest point', () => {
            expect(depthService.rockBottomTime).toBe(0);
            expect(depthService.rockBottomTimeValid).toBe(true);
            expect(depthService.rockBottomStart).toBe(720);
        });

        it('Default is shown as time of the deepest point', () => {
            expect(depthService.rockBottomTimeText).toBeNull();
            expect(depthService.rockBottomPlaceholder).toBe('00:12');
        });

        it('Maximum is end of the user defined segments', () => {
            depthService.addSegment();
            expect(depthService.rockBottomMaxTime).toBe(1320);
        });

        it('Text sets custom time in seconds and fires depth change', () => {
            const dispatcher = TestBed.inject(ReloadDispatcher);
            const spy = vi.spyOn(dispatcher, 'sendDepthChanged');
            depthService.setRockBottomTimeText('00:07');
            expect(depthService.rockBottomTime).toBe(420);
            expect(depthService.rockBottomTimeText).toBe('00:07');
            expect(spy).toHaveBeenCalledWith();
        });

        it('Empty text returns default', () => {
            depthService.setRockBottomTimeText('00:07');
            depthService.setRockBottomTimeText('');
            expect(depthService.rockBottomTime).toBe(0);
            expect(depthService.rockBottomTimeText).toBeNull();
        });

        it('Reset returns default', () => {
            depthService.setRockBottomTimeText('00:07');
            depthService.resetRockBottomTime();
            expect(depthService.rockBottomTime).toBe(0);
            expect(depthService.rockBottomStart).toBe(720);
        });

        it('Switching to simple profile resets custom time', () => {
            depthService.setRockBottomTimeText('00:07');
            depthService.setSimple();
            expect(depthService.rockBottomTime).toBe(0);
        });

        it('Custom time is used as start and fires depth change', () => {
            const dispatcher = TestBed.inject(ReloadDispatcher);
            const spy = vi.spyOn(dispatcher, 'sendDepthChanged');
            depthService.addSegment();
            depthService.rockBottomTime = 1320;
            expect(depthService.rockBottomStart).toBe(1320);
            expect(spy).toHaveBeenCalledWith();
        });

        it('Time out of dive is invalid and falls back to deepest point', () => {
            depthService.addSegment();
            depthService.rockBottomTime = 1320;
            depthService.removeSegment(depthService.levels[2]);
            expect(depthService.rockBottomTimeValid).toBe(false);
            expect(depthService.rockBottomStart).toBe(720);
        });
    });

    describe('Turn time applicability', () => {
        it('Applies to two segments, where the second does not end at the surface', () => {
            expect(depthService.segments.length).toBe(2);
            expect(depthService.turnTimeApplicable).toBe(true);
        });

        it('Does not apply to more than two segments', () => {
            depthService.addSegment();
            expect(depthService.turnTimeApplicable).toBe(false);
        });

        it('Does not apply, when the second segment ends at the surface', () => {
            depthService.segments[1].endDepth = 0;
            depthService.levelChanged();
            expect(depthService.turnTimeApplicable).toBe(false);
        });
    });

    describe('Depths', () => {
        let tanksService: TanksService;

        beforeEach(() => {
            tanksService = TestBed.inject(TanksService);
        });

        it('Add correct segment to the end', () => {
            depthService.addSegment();
            const added = depthService.segments[2];
            expect(added.endDepth).toBe(30);
            expect(added.duration).toBe(600);
        });

        it('Added segment has previous segment tank', () => {
            depthService.addSegment();
            tanksService.addTank();
            depthService.segments[2].tank = tanksService.tankData[1];
            depthService.addSegment();
            expect(depthService.segments[3].tank).toBe(tanksService.tankData[1]);
        });

        it('Remove first segment sets initial depth to 0m', () => {
            depthService.addSegment();
            const first = depthService.levels[0];
            depthService.removeSegment(first);
            const firstSegment = depthService.segments[0];
            expect(firstSegment.startDepth).toBe(0);
        });

        it('Remove middle segment corrects start depths', () => {
            depthService.segments[1].endDepth = 40;
            depthService.addSegment();
            const middleSegment = depthService.levels[1];
            depthService.removeSegment(middleSegment);
            const middle = depthService.segments[1];
            expect(middle.startDepth).toBe(30);
        });

        it('Remove Tank Updates segment reference to first tank', () => {
            tanksService.addTank();
            tanksService.addTank();
            const secondTank = tanksService.tanks[1];
            depthService.addSegment();
            const lastSegment = depthService.segments[1];
            lastSegment.tank = secondTank.algorithmTank;
            tanksService.removeTank(secondTank);

            expect(lastSegment.tank).toEqual(tanksService.firstTank.tank);
        });
    });

    describe('Extend deepest segment', () => {
        let originalBottomTime: number;
        let reloadedSpy: MockInstance<(source: DepthsService) => void>;

        beforeEach(() => {
            originalBottomTime = depthService.segments[1].duration;
            const dispatcher = TestBed.inject(ReloadDispatcher);
            reloadedSpy = vi.spyOn(dispatcher, 'sendDepthsReloaded');
        });

        it('Depth adds 5 m to the deepest segment only', () => {
            depthService.extendDeepestDepth();
            expect(depthService.plannedDepthMeters).toBe(35);
            expect(depthService.segments[1].duration).toBe(originalBottomTime);
            expect(depthService.levels[1].endDepth).toBe(35);
        });

        it('Duration adds 5 minutes to the deepest segment only', () => {
            depthService.extendDeepestDuration();
            expect(depthService.plannedDepthMeters).toBe(30);
            expect(depthService.segments[1].duration).toBe(originalBottomTime + 300);
        });

        it('Depth and duration adds 5 m and 5 minutes to the deepest segment', () => {
            depthService.extendDeepestDepthAndDuration();
            expect(depthService.plannedDepthMeters).toBe(35);
            expect(depthService.segments[1].duration).toBe(originalBottomTime + 300);
        });

        it('Depth adds 15 ft in imperial units', () => {
            TestBed.inject(UnitConversion).imperialUnits = true;
            depthService.extendDeepestDepth();
            expect(depthService.plannedDepthMeters).toBeCloseTo(30 + 4.572, 6);
        });

        it('Notifies depths reloaded', () => {
            depthService.extendDeepestDuration();
            expect(reloadedSpy).toHaveBeenCalledWith(depthService);
        });
    });

    describe('Imperial Units', () => {
        beforeEach(() => {
            const units = TestBed.inject(UnitConversion);
            units.imperialUnits = true;
        });

        it('Updates end depth', () => {
            const last = depthService.levels[1];
            last.endDepth = 70;
            const result = last.segment.endDepth;
            expect(result).toBeCloseTo(21.336, 6);
        });

        it('Converts start depth', () => {
            const last = depthService.levels[1];
            last.segment.startDepth = 6.096;
            expect(last.startDepth).toBeCloseTo(20, 6);
        });

        it('Adjusts tank label', () => {
            const last = depthService.levels[1];
            const tank = last.tank;
            tank.startPressure = 3000;
            tank.workingPressure = 3000;
            tank.size = 100;
            expect(last.tankLabel).toBe('1. Air/100/3000');
        });

        it('Defaults to 100 tf', inject(
            [DiveResults, TanksService, OptionsService],
            (dive: DiveResults, tanksService: TanksService, optionsService: OptionsService) => {
                const units = new UnitConversion();
                units.imperialUnits = true; // before the depths service was even created
                const sut = new DepthsService(units, tanksService, dive, optionsService, new ReloadDispatcher());
                expect(sut.plannedDepth).toBeCloseTo(100, 6);
            }));
    });
});
