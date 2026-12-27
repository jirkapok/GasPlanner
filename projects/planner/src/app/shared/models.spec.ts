import { computed } from '@angular/core';
import { EventsFactory, StandardGases, Tank } from 'scuba-physics';
import { UnitConversion } from './UnitConversion';
import { BoundEvent, TankBound } from './models';

describe('Bound tank', () => {
    const units: UnitConversion = new UnitConversion();
    let tank: TankBound;

    beforeEach(() => {
        units.imperialUnits = false;
        tank = new TankBound(Tank.createDefault(), units);
    });

    it('Generates Label', () => {
        tank.id = 3;
        expect(tank.label).toBe('3. Air/15/200');
    });

    it('Generates description without the id', () => {
        tank.id = 3;
        expect(tank.description).toBe('Air/15/200');
    });

    it('Working pressure can\'t be NaN', () => {
        tank.workingPressure = NaN;
        expect(tank.workingPressure).not.toBeNaN();
    });

    it('Rounds size to one decimal', () => {
        tank.size = 12.354;
        expect(tank.size).toBe(12.4);
    });

    it('sizeLiters keeps liters', () => {
        units.imperialUnits = true;
        tank.sizeLiters = 15;
        expect(tank.tank.size).toBe(15);
        units.imperialUnits = false;
        expect(tank.size).toBe(15);
    });

    it('startPressureBars keeps bars', () => {
        units.imperialUnits = true;
        tank.startPressureBars = 180;
        expect(tank.tank.startPressure).toBe(180);
        units.imperialUnits = false;
        expect(tank.startPressure).toBe(180);
    });

    it('consumedBars keeps bars', () => {
        units.imperialUnits = true;
        tank.consumedBars = 50;
        expect(tank.tank.consumed).toBe(50);
        units.imperialUnits = false;
        expect(tank.consumed).toBe(50);
    });

    it('tank reads are tracked', () => {
        const c = computed(() => tank.tank.o2);
        expect(c()).toBe(21);
        tank.o2 = 32;
        expect(c()).toBe(32);
    });

    describe('Imperial units', () => {
        beforeEach(() => {
            units.imperialUnits = true;
            tank = new TankBound(Tank.createDefault(), units);
        });

        it('Rounds label depending on units', () => {
            expect(tank.label).toBe('0. Air/125.7/2900.8');
        });

        it('Rounds size to one decimal in cuft', () => {
            tank.size = 80.0789;
            expect(tank.size).toBeCloseTo(80.1, 10);
        });

        it('Set Working pressure keeps unrounded size', () => {
            const expectedSize = tank.size;
            tank.workingPressure = 3000;
            expect(tank.size).toBeCloseTo(expectedSize, 6);
        });

        it('Set Working pressure keeps target size', () => {
            const expectedSize = 160;
            tank.size = expectedSize;
            tank.workingPressure = 3000;
            expect(tank.size).toBeCloseTo(expectedSize, 6);
        });
    });
});

describe('BoundEvent', () => {
    it('Gas name of gas switch', () => {
        const sut = new BoundEvent(new UnitConversion(), EventsFactory.createGasSwitch(10, 21, StandardGases.ean50));
        expect(sut.gasName).toEqual('EAN50');
    });

    it('Nitrogen over ICD limit is in percentage points', () => {
        const event = EventsFactory.createIsobaricCounterDiffusion(10, 21, StandardGases.ean50, 0.0412);
        const sut = new BoundEvent(new UnitConversion(), event);
        expect(sut.n2OverLimit).toEqual(4.1);
    });

    it('Nitrogen over ICD limit is 0 for other events', () => {
        const sut = new BoundEvent(new UnitConversion(), EventsFactory.createHighPpO2(10, 20));
        expect(sut.n2OverLimit).toEqual(0);
    });

    it('Empty gas name for event without gas', () => {
        const sut = new BoundEvent(new UnitConversion(), EventsFactory.createHighPpO2(10, 20));
        expect(sut.gasName).toEqual('');
    });
});
