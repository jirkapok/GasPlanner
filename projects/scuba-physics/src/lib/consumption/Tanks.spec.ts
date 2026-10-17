import { Tank, Tanks } from './Tanks';
import { StandardGases } from '../gases/StandardGases';

describe('Tank', () => {
    let tank: Tank;

    beforeEach(() => {
        tank = Tank.createDefault();
    });

    describe('Enabled', () => {
        it('New tank is enabled', () => {
            expect(tank.enabled).toBeTrue();
        });

        it('Load from copies enabled', () => {
            const source = Tank.createDefault();
            source.enabled = false;
            tank.loadFrom(source);
            expect(tank.enabled).toBeFalse();
        });

        it('Filters only enabled tanks keeping ids', () => {
            const second = Tank.createDefault();
            second.id = 2;
            second.enabled = false;
            const third = Tank.createDefault();
            third.id = 3;
            expect(Tanks.enabled([tank, second, third])).toEqual([tank, third]);
        });
    });

    describe('Gas content precision', () => {
        it('Fixes O2 29%', () => {
            tank.o2 = 29;
            expect(tank.o2).toBe(29);
        });

        it('Fixes He 29%', () => {
            tank.he = 29;
            expect(tank.he).toBe(29);
        });

        describe('Pins Air O2', () => {
            it('Pins 21 % to 0.209 fO2', () => {
                tank.o2 = 21;
                expect(tank.gas.fO2).toBeCloseTo(0.209, 3);
            });

            it('Unpins from 0.209 fO2 to 21 %', () => {
                tank.gas.fO2 = 0.209;
                expect(tank.o2).toBeCloseTo(21, 3);
            });
        });

        describe('N2 content', () => {
            it('N2 fills rest of the content for pinned O2', () => {
                tank.o2 = 21;
                expect(tank.n2).toBeCloseTo(79, 3);
            });

            it('N2 fills rest of the content', () => {
                tank.o2 = 10;
                tank.he = 70;
                expect(tank.n2).toBeCloseTo(20, 3);
            });
        });

        describe('Assigns O2 and He together', () => {
            it('Pins 21 % O2 to Air, when He is removed from trimix', () => {
                tank.assignGas(21, 35);
                tank.assignGas(21, 0);
                expect(tank.gas.compositionEquals(StandardGases.air)).toBeTruthy();
            });

            it('Does not pin 21 % O2, when He is added to Air', () => {
                tank.assignGas(21, 35);
                expect(tank.gas.fO2).toBeCloseTo(0.21, 3);
                expect(tank.gas.fHe).toBeCloseTo(0.35, 3);
            });

            it('Assigns trimix to pure oxygen tank', () => {
                tank.assignGas(100, 0);
                tank.assignGas(10, 70);
                expect(tank.o2).toBeCloseTo(10, 3);
                expect(tank.he).toBeCloseTo(70, 3);
            });

            it('He wins, when the content exceeds 100 %', () => {
                tank.assignGas(100, 70);
                expect(tank.o2).toBeCloseTo(30, 3);
                expect(tank.he).toBeCloseTo(70, 3);
            });

            it('Fits stored volume to the new gas', () => {
                tank.assignGas(10, 70);
                const expected = Tank.realVolume2(tank.size, tank.startPressure, tank.gas);
                expect(tank.volume).toBeCloseTo(expected, 6);
            });
        });

        describe('Not pining Air O2 for trimix', () => {
            it('Does not apply 21 % 02', () => {
                tank.he = 10;
                tank.o2 = 21;
                expect(tank.gas.fO2).toBeCloseTo(0.21, 3);
            });

            it('0.209 O2 is not affected', () => {
                tank.he = 10;
                tank.gas.fO2 = 0.209;
                expect(tank.o2).toBeCloseTo(20.9, 3);
            });
        });
    });

    describe('Full', () => {
        it('has nothing consumed', () => {
            expect(tank.endPressure).toBe(200);
        });

        it('has reserve', () => {
            expect(tank.hasReserve).toBeTruthy();
        });

        it('percent remaining is 100', () => {
            expect(tank.percentsRemaining).toBe(100);
        });

        it('percent rock bottom is 0', () => {
            expect(tank.percentsReserve).toBe(0);
        });
    });

    describe('Empty', () => {
        beforeEach(() => {
            tank.consumed = 200;
            tank.reserve = 50;
        });

        it('empty end pressure 100', () => {
            expect(tank.endPressure).toBe(0);
        });

        it('has not reserve', () => {
            expect(tank.hasReserve).toBeFalsy();
        });

        it('percent remaining is 0', () => {
            expect(tank.percentsRemaining).toBe(0);
        });

        it('empty percent rock bottom is 25', () => {
            expect(tank.percentsReserve).toBe(25);
        });
    });

    describe('Consumed, but still reserve', () => {
        beforeEach(() => {
            tank.consumed = 100;
            tank.reserve = 50;
        });

        it('end pressure 100', () => {
            expect(tank.endPressure).toBe(100);
        });

        it('consumed has reserve', () => {
            expect(tank.hasReserve).toBeTruthy();
        });

        it('percent remaining is 50', () => {
            expect(tank.percentsRemaining).toBeCloseTo(50, 1);
        });

        it('percent rock bottom is 25', () => {
            expect(tank.percentsReserve).toBe(25);
        });
    });

    describe('Consumed more than reserve', () => {
        beforeEach(() => {
            tank.consumed = 150;
            tank.reserve = 100;
        });

        it('end pressure 50', () => {
            expect(tank.endPressure).toBe(50);
        });

        it('has no reserve', () => {
            expect(tank.hasReserve).toBeFalsy();
        });

        it('percent remaining is 25', () => {
            expect(tank.percentsRemaining).toBe(25);
        });

        it('percent rock bottom is 50', () => {
            expect(tank.percentsReserve).toBeCloseTo(50, 1);
        });
    });

    describe('Sets only valid values', () => {
        describe('Start pressure', () => {
            it('can`t be negative', () => {
                tank.startPressure = -100;
                expect(tank.startPressure).toBe(0);
            });

            it('prevents minimum 0 b end pressure', () => {
                tank.consumed = 150;
                tank.startPressure = 100;
                expect(tank.endPressure).toBe(0);
                expect(tank.consumed).toBe(100);
            });

            it('preserves consumed volume', () => {
                tank.consumed = 50;
                tank.startPressure = 150;
                expect(tank.endPressure).toBe(103);
                expect(tank.consumed).toBe(47);
            });

            it('0 b start pressure does not preserve consumed', () => {
                tank.consumed = 50;
                tank.startPressure = 0;

                expect(tank.endPressure).toBe(0);
                expect(tank.consumed).toBe(0);
                expect(tank.volume).toBe(0);
            });
        });

        describe('Size', () => {
            it('can`t be negative', () => {
                tank.size = -10;
                expect(tank.size).toBe(0.1);
            });

            it('prevents minimum 0 b end pressure', () => {
                tank.consumed = 150;
                tank.size = 5;
                expect(tank.endPressure).toBe(0);
                expect(tank.consumed).toBe(200);
            });

            it('preserves consumed volume', () => {
                tank.consumed = 50;
                tank.size = 7.5;
                expect(tank.endPressure).toBe(103);
                expect(tank.consumed).toBe(97);
            });

            it('0 L size preserves consumed', () => {
                tank.consumed = 50;
                tank.size = 0;

                expect(tank.startPressure).toBe(200);
                expect(tank.endPressure).toBe(0);
                expect(tank.consumed).toBe(200);
                expect(tank.volume).toBeCloseTo(19.2865149, 6);
            });

            it('0.2 L size preserves consumed', () => {
                tank.consumed = 50;
                tank.size = 0.2;

                expect(tank.startPressure).toBe(200);
                expect(tank.endPressure).toBe(0);
                expect(tank.consumed).toBe(200);
                expect(tank.volume).toBeCloseTo(38.573030, 6);
            });
        });

        describe('Consumed', () => {
            it('Set more than available sets only available', () => {
                tank.consumed = 300;
                expect(tank.consumed).toBe(200);
            });

            it('Set negative amount sets 0 bars consumed', () => {
                tank.consumed = -100;
                expect(tank.consumed).toBe(0);
            });
        });

        describe('Consumed Volume', () => {
            it('Can`t set negative consumed volume', () => {
                tank.consumedVolume = -300;
                expect(tank.consumedVolume).toBe(0);
                expect(tank.consumed).toBe(0);
            });

            it('Sets corresponding volume', () => {
                tank.consumedVolume = 1500;
                expect(tank.consumedVolume).toBe(1500);
                expect(tank.consumed).toBe(108);
            });

            it('Can`t set more consumed volume then available', () => {
                tank.consumedVolume = 3200;
                expect(tank.consumedVolume).toBeCloseTo(2893, 1);
                expect(tank.consumed).toBe(200);
            });
        });

        describe('Reserve', () => {
            it('Reserve can`t be negative', () => {
                tank.reserve = -100;
                expect(tank.reserve).toBe(0);
            });

            it('Reserve volume can`t be negative', () => {
                tank.reserveVolume = -100;
                expect(tank.reserveVolume).toBe(0);
            });

            it('Reserve volume can`t exceed available volume', () => {
                tank.reserveVolume = 4000;
                expect(tank.reserveVolume).toBeCloseTo(2893, 1);
            });

            it('Set reserve volume updates also pressure', () => {
                tank.reserveVolume = 450;
                expect(tank.reserve).toBe(30);
            });

            it('Set reserve pressure updates also volume', () => {
                tank.reserve = 20;
                expect(tank.reserveVolume).toBeCloseTo(301.7, 1);
            });

            it('Set reserve pressure does not round the set value', () => {
                const expected = 2;
                tank.reserve = expected;
                expect(tank.reserve).toBeCloseTo(expected, 6);
            });
        });
    });

    describe('Assign standard gas', () => {
        it('Assigns both O2 and He fractions', () => {
            const modified = new Tank(10, 200, 21);
            modified.assignStandardGas('10/70');
            expect(modified.gas).toEqual(StandardGases.trimix1070);
        });

        it('Updates volume to the new gas', () => {
            tank.assignStandardGas('Ean32');
            const expected = new Tank(15, 200, 32).volume;

            expect(tank.volume).toBeCloseTo(expected, 6);
        });

        it('Nothing changed if, gas wasn\'t found', () => {
            const modified = new Tank(10, 200, 21);
            modified.assignStandardGas('unknown');
            expect(modified.gas).toEqual(StandardGases.air);
        });

        it('standard gas assignment', () => {
            const modified = new Tank(10, 200, 21);
            modified.assignStandardGas('Trimix 18/45');
            expect(modified.gas.contentCode).toBeCloseTo(18004500);
        });
    });

    describe('Load From', () => {
        it('Copy all properties', () => {
            // size is also copied
            const modified = new Tank(24, 100, 18);
            modified.gas.fHe = 0.35;
            modified.reserve = 60;
            modified.loadFrom(tank);
            expect(modified).toEqual(Tank.createDefault());
        });

        it('Copies precise reserve volume', () => {
            const source = Tank.createDefault();
            source.reserveVolume = 664.3824705;
            const target = new Tank(10, 100, 32);

            target.loadFrom(source);

            expect(target.reserveVolume).toBe(664.3824705);
            expect(target.reserve).toBe(source.reserve);
        });
    });

    describe('Create valid', () => {
        it('Size needs to at least 0.1 liter', () => {
            expect(() => new Tank(0, 100, 18)).toThrow();
        });

        it('Start pressure needs to be positive number', () => {
            expect(() => new Tank(10, -1, 18)).toThrow();
        });

        it('0 b Start pressure is valid', () => {
            expect(() => new Tank(10, 0, 18)).not.toThrow();
        });
    });

    describe('Real volumes', () => {
        const filledTank = new Tank(10, 200, 21);

        it('Real volume', () => {
            expect(filledTank.volume).toBeCloseTo(1928.651, 3);
        });

        it('Real reserve volume', () => {
            filledTank.reserve = 50;
            expect(filledTank.reserveVolume).toBeCloseTo(504.571, 3);
        });

        it('Real consumed volume', () => {
            filledTank.consumed = 100;
            expect(filledTank.consumedVolume).toBeCloseTo(923.849, 3);
        });

        it('End pressure is complement of start pressure and consumed', () => {
            const sut = Tank.createDefault();
            sut.startPressure = 150;
            sut.consumed = 100;

            expect(sut.endPressure).toBeCloseTo(50, 3);
        });

        it('End volume is complement of start pressure and consumed', () => {
            const sut = Tank.createDefault();
            sut.startPressure = 150;
            sut.consumed = 100;

            expect(sut.volume).toBeCloseTo(2225.389, 3);
            expect(sut.consumedVolume).toBeCloseTo(1468.531, 3);
            expect(sut.endVolume).toBeCloseTo(756.857, 3);
        });

        it('End volume equals volume of end pressure', () => {
            const sut = Tank.createDefault();
            sut.startPressure = 150;
            sut.consumed = 100;
            const endTank = new Tank(15, 50, 21);

            expect(sut.endVolume).toBeCloseTo(endTank.volume, 3);
        });

        it('Consumed volume is pressure drop from start pressure', () => {
            const sut = new Tank(15, 200, 20.9);
            sut.consumedVolume = 1758.7324649999996; // #138 dive

            expect(sut.consumed).toBe(126);
            expect(sut.endPressure).toBe(74);
        });

        it('zero consumed volume is zero bars', () => {
            const sut = new Tank(15, 200, 20.9);
            sut.consumedVolume = 0;

            expect(sut.consumed).toBe(0);
            expect(sut.endPressure).toBe(200);
        });

        it('consumed bars round trip', () => {
            const sut = Tank.createDefault();
            sut.consumed = 100;
            const volume = sut.consumedVolume;
            sut.consumedVolume = volume;

            expect(sut.consumed).toBe(100);
            expect(sut.endVolume).toBeCloseTo(new Tank(15, 100, 21).volume, 6);
        });

        it('Real volume of helium in 50 L tank at 200 b is 9134 L', () => {
            const sut = new Tank(50, 200, 21);
            sut.he = 100;

            expect(sut.volume).toBeCloseTo(9134, 0);
            expect(sut.startPressure).toBeCloseTo(200, 3);
            expect(sut.he).toBeCloseTo(100, 0);
            expect(sut.o2).toBeCloseTo(0, 0);
        });

        it('Real volume of oxygen in 50 L tank at 200 b is 9134 L', () => {
            const sut = new Tank(50, 200, 21);
            sut.o2 = 100;

            expect(sut.volume).toBeCloseTo(10440, 0);
            expect(sut.startPressure).toBeCloseTo(200, 3);
            expect(sut.he).toBeCloseTo(0, 0);
            expect(sut.o2).toBeCloseTo(100, 0);
        });

        it('Set reserve volume to reasonable volume', () => {
            const sut = new Tank(24, 200, 21);
            sut.reserveVolume = 18500; // cca 770 b theoretical pressure
            expect(sut.reserve).toBeCloseTo(200, 6);
            expect(sut.reserveVolume).toBeCloseTo(4628.763582, 6);
        });

        it('Set consumed volume to reasonable volume', () => {
            const sut = new Tank(24, 200, 21);
            sut.consumedVolume = 18500;
            expect(sut.consumed).toBeCloseTo(200, 6);
            expect(sut.consumedVolume).toBeCloseTo(4628.763582, 6);
        });
    });
});
