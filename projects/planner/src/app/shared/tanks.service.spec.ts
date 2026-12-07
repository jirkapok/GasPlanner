import { TestBed } from '@angular/core/testing';
import { CircuitType, Tank } from 'scuba-physics';
import { TankBound } from './models';
import { TanksService } from './tanks.service';
import { UnitConversion } from './UnitConversion';
import { ReloadDispatcher } from './reloadDispatcher';

describe('TanksService', () => {
    let service: TanksService;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                UnitConversion, TanksService, ReloadDispatcher
            ]
        });
        service = TestBed.inject(TanksService);
    });

    it('Has one default tank', () => {
        const tanksCount = service.tanks.length;
        expect(tanksCount).toEqual(1);
    });

    it('Provides first tank', () => {
        const tanksCount = service.tanks[0];
        expect(tanksCount).toEqual(service.firstTank);
    });

    it('Added tank receives ID', () => {
        service.addTank();
        const count = service.tanks.length;
        const added = service.tanks[count - 1];

        expect(added.id).toEqual(2);
    });

    describe('Disable', () => {
        beforeEach(() => {
            service.addTank();
            service.addTank();
        });

        it('First tank can`t be disabled', () => {
            expect(service.canDisable(service.tanks[0], CircuitType.oc, [])).toBe(false);
        });

        it('Unused tank can be disabled', () => {
            expect(service.canDisable(service.tanks[2], CircuitType.oc, [])).toBe(true);
        });

        it('Tank used in depths can`t be disabled', () => {
            const used = service.tanks[2];
            expect(service.canDisable(used, CircuitType.oc, [used.algorithmTank])).toBe(false);
        });

        it('mCCR oxygen tank can`t be disabled', () => {
            expect(service.canDisable(service.tanks[1], CircuitType.mccr, [])).toBe(false);
        });

        it('Disabled tank can be enabled again', () => {
            const tank = service.tanks[2];
            service.setEnabled(tank, false);
            expect(service.canDisable(tank, CircuitType.oc, [tank.algorithmTank])).toBe(true);
        });

        it('Sets enabled and fires change', () => {
            const dispatcher = TestBed.inject(ReloadDispatcher);
            let fired = false;
            dispatcher.tankChanged$.subscribe(() => fired = true);
            service.setEnabled(service.tanks[2], false);
            expect(service.tanks[2].tank.enabled).toBe(false);
            expect(fired).toBe(true);
        });

        it('Enabled tanks exclude disabled', () => {
            const disabled = service.tanks[2];
            service.setEnabled(disabled, false);
            expect(service.enabledTanks).not.toContain(disabled);
            expect(service.enabledTanks.length).toEqual(2);
        });

        it('Closed circuit enables moved disabled oxygen tank', () => {
            const oxygen = service.tanks[2];
            oxygen.o2 = 100;
            service.setEnabled(oxygen, false);
            service.prepareForClosedCircuit();
            expect(service.tanks[1]).toBe(oxygen);
            expect(oxygen.enabled).toBe(true);
        });
    });

    describe('Remove', () => {
        beforeEach(() => {
            service.addTank();
            service.addTank();
            const secondTank = service.tanks[1];
            service.removeTank(secondTank);
        });

        it('Tank is removed', () => {
            expect(service.tanks.length).toEqual(2);
        });

        it('Tank ids are updated', () => {
            const secondTank = service.tanks[1];
            expect(secondTank.id).toEqual(2);
        });
    });

    describe('Copy consumption', () => {
        beforeEach(() => {
            service.addTank();
        });

        it('copies consumption by tank id', () => {
            service.copyTanksConsumption([
                { id: 2, consumedVolume: 500, reserveVolume: 600 },
                { id: 1, consumedVolume: 300, reserveVolume: 400 }
            ]);

            expect(service.tanks[0].tank.consumedVolume).toBe(300);
            expect(service.tanks[0].tank.reserveVolume).toBe(400);
            expect(service.tanks[1].tank.consumedVolume).toBe(500);
            expect(service.tanks[1].tank.reserveVolume).toBe(600);
        });

        it('keeps consumption of tank added during calculation', () => {
            service.copyTanksConsumption([{ id: 1, consumedVolume: 300, reserveVolume: 400 }]);

            expect(service.tanks[0].tank.consumedVolume).toBe(300);
            expect(service.tanks[1].tank.consumedVolume).toBe(0);
        });

        it('keeps consumed liters sent by the worker', () => {
            service.copyTanksConsumption([{ id: 1, consumedVolume: 1000, reserveVolume: 500 }]);

            expect(service.tanks[0].tank.consumedVolume).toBe(1000);
            const tank = service.tanks[0].tank;
            const reference = new Tank(tank.size, tank.startPressure, tank.o2);
            reference.consumedVolume = 1000;

            expect(tank.reserveVolume).toBe(500);
            expect(tank.consumed).toBe(reference.consumed);
        });

        it('ignores consumption of tank removed during calculation', () => {
            service.removeTank(service.tanks[1]);

            service.copyTanksConsumption([
                { id: 1, consumedVolume: 300, reserveVolume: 400 },
                { id: 2, consumedVolume: 500, reserveVolume: 600 }
            ]);

            expect(service.tanks.length).toBe(1);
            expect(service.tanks[0].tank.consumedVolume).toBe(300);
        });
    });

    describe('Load from', () => {
        it('Doesn\'t update by empty array', () => {
            service.loadFrom([]);
            expect(service.tanks.length).toEqual(1);
        });

        describe('multiple tanks', () => {
            let tanksReloaded = false;

            beforeEach(() => {
                const dispatcher = TestBed.inject(ReloadDispatcher);
                dispatcher.tanksReloaded$.subscribe(() => tanksReloaded = true);

                const newTanks = [
                    Tank.createDefault(),
                    Tank.createDefault(),
                ];
                service.loadFrom(newTanks);
            });

            it('Loads new Tanks', () => {
                expect(service.tanks.length).toEqual(2);
            });

            it('Renumbers tanks', () => {
                const secondTank = service.tanks[1];
                expect(secondTank.id).toEqual(2);
            });

            it('Fires reloaded', () => {
                expect(tanksReloaded).toBeTruthy();
            });
        });
    });

    describe('Switch to simple', () => {
        let firstTank: TankBound;

        beforeEach(() => {
            service.addTank();
            service.addTank();
            firstTank = service.firstTank;
            firstTank.he = 45;
            firstTank.o2 = 18;
            service.resetToSimple();
        });

        it('Resets gases to one only', () => {
            expect(service.tanks.length).toBe(1);
        });

        it('Keeps first gas content', () => {
            const expectedO2 = 50;
            firstTank.o2 = expectedO2;
            firstTank.he = 0;
            service.resetToSimple();
            expect(firstTank.o2).toBe(expectedO2);
        });

        it('Resets gas content to editable gas', () => {
            expect(firstTank.o2).toBe(21);
            expect(firstTank.he).toBe(0);
        });
    });

    describe('Defaults', () => {
        describe('Metric', () => {
            it('Default tanks is 15 L', () => {
                const tankSize = service.firstTank.size;
                expect(tankSize).toBe(15);
            });

            it('Default second tank is S80 11 L', () => {
                service.addTank();
                const tankSize = service.tanks[1].size;
                expect(tankSize).toBe(11.1);
            });

            // working pressure is relevant only when switching units for existing tanks
            it('Default working pressure for 15 L', () => {
                const workingPressure = service.firstTank.workingPressure;
                expect(workingPressure).toBeCloseTo(0, 3);
            });

            it('Default second tank working pressure for S80 11 L', () => {
                service.addTank();
                const workingPressure = service.tanks[1].workingPressure;
                expect(workingPressure).toBeCloseTo(0, 3);
            });
        });

        describe('Imperial', () => {
            beforeEach(() => {
                const units = TestBed.inject(UnitConversion);
                units.imperialUnits = true;
                service = new TanksService(units, new ReloadDispatcher());
            });

            it('Default tanks is 117 cuft', () => {
                const tankSize = service.firstTank.size;
                expect(tankSize).toBe(124.1);
            });

            it('Default second tank is S80 80 cuft', () => {
                service.addTank();
                const tankSize = service.tanks[1].size;
                expect(tankSize).toBe(80.1);
            });

            it('Default working pressure for 177 cuft', () => {
                const workingPressure = service.firstTank.workingPressure;
                expect(workingPressure).toBeCloseTo(3442);
            });

            it('Default second tank working pressure for S80 80 cuft', () => {
                service.addTank();
                const workingPressure = service.tanks[1].workingPressure;
                expect(workingPressure).toBeCloseTo(3000);
            });
        });
    });
});
