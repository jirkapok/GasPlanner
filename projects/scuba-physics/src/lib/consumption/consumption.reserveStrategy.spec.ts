import { Tank } from './Tanks';
import { Segment } from '../depths/Segments';
import { Time } from '../physics/Time';
import { Consumption } from './consumption';
import { ConsumptionOptions, ReserveRules, ReserveStrategy } from './consumptionCommon';
import { ConsumptionByGas } from './consumptionByGas';
import { Diver } from './Diver';
import { DepthConverter } from '../physics/depth-converter';
import { OptionExtensions } from '../algorithm/Options.testing';
import { OpenCircuitBreathing } from '../ccr/BreathingModel';
import { Salinity } from '../physics/pressure-converter';
import { SafetyStop } from '../algorithm/Options';
import { PlanFactory } from '../depths/PlanFactory';

describe('Consumption - Reserve strategy', () => {
    describe('Reserve rules', () => {
        it('All usable keeps rock bottom', () => {
            expect(ReserveRules.apply(ReserveStrategy.all, 3000, 900)).toBe(900);
        });

        it('Half usable keeps rock bottom, because profile already contains the way back', () => {
            expect(ReserveRules.apply(ReserveStrategy.half, 3000, 900)).toBe(900);
        });

        it('Thirds usable adds third of gas above rock bottom', () => {
            expect(ReserveRules.apply(ReserveStrategy.third, 3000, 900)).toBe(1600);
        });

        it('Thirds usable keeps rock bottom when tank has less than rock bottom', () => {
            expect(ReserveRules.apply(ReserveStrategy.third, 600, 900)).toBe(900);
        });

        it('Fit keeps known strategy', () => {
            expect(ReserveRules.fit(ReserveStrategy.third)).toBe(ReserveStrategy.third);
        });

        it('Fit uses all usable for unknown strategy', () => {
            expect(ReserveRules.fit(7)).toBe(ReserveStrategy.all);
        });

        it('Fit uses all usable for missing strategy', () => {
            expect(ReserveRules.fit(undefined)).toBe(ReserveStrategy.all);
        });

        it('Undefined strategy keeps rock bottom', () => {
            expect(ReserveRules.apply(undefined, 3000, 900)).toBe(900);
        });
    });

    const depthConverter = DepthConverter.forFreshWater();
    const openCircuit = new OpenCircuitBreathing(depthConverter);
    const options = OptionExtensions.createOptions(1, 1, 1.4, 1.6, Salinity.fresh);
    options.safetyStop = SafetyStop.never;
    options.problemSolvingDuration = 2;

    const createOptions = (strategy?: ReserveStrategy): ConsumptionOptions => ({
        diver: new Diver(20),
        primaryTankReserve: 30,
        stageTankReserve: 20,
        reserveStrategy: strategy
    });

    const createProfile = (tank: Tank): Segment[] => [
        new Segment(0, 20, tank, Time.oneMinute * 2),
        new Segment(20, 20, tank, Time.oneMinute * 10),
        new Segment(20, 0, tank, Time.oneMinute * 2)
    ];

    describe('Tanks', () => {
        const reserveOf = (strategy?: ReserveStrategy): number => {
            const tank = new Tank(15, 200, 21);
            const consumption = new Consumption(depthConverter, openCircuit);
            consumption.consumeFromTanks(createProfile(tank), options, [tank], createOptions(strategy));
            return tank.reserveVolume;
        };

        it('Default strategy equals all usable', () => {
            expect(reserveOf(undefined)).toBeCloseTo(reserveOf(ReserveStrategy.all), 6);
        });

        it('Half usable equals all usable', () => {
            expect(reserveOf(ReserveStrategy.half)).toBeCloseTo(reserveOf(ReserveStrategy.all), 6);
        });

        it('Thirds usable reserves third of gas above rock bottom', () => {
            const rockBottom = reserveOf(ReserveStrategy.all);
            const tank = new Tank(15, 200, 21);
            const expected = rockBottom + (tank.volume - rockBottom) / 3;
            expect(reserveOf(ReserveStrategy.third)).toBeCloseTo(expected, 6);
        });
    });

    describe('By gas', () => {
        const reserveOf = (strategy?: ReserveStrategy): number => {
            const tank = new Tank(15, 200, 21);
            const profile = createProfile(tank);
            const emergencyAscent = PlanFactory.emergencyAscent(profile, options, [tank], openCircuit);
            const sut = new ConsumptionByGas(depthConverter, openCircuit);
            return sut.consume(profile, emergencyAscent, [tank], createOptions(strategy))[0].reserve;
        };

        it('Thirds usable reserves third of gas above rock bottom per gas', () => {
            const rockBottom = reserveOf(ReserveStrategy.all);
            const tank = new Tank(15, 200, 21);
            const expected = rockBottom + (tank.volume - rockBottom) / 3;
            expect(reserveOf(ReserveStrategy.third)).toBeCloseTo(expected, 6);
        });
    });
});
