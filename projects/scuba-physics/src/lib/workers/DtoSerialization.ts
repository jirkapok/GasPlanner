import { CalculatedProfile, CalculatedProfileStatistics, Event, Events } from '../algorithm/CalculatedProfile';
import { Compartments } from '../algorithm/Compartments';
import { AirBreakOptions, Options } from '../algorithm/Options';
import { LoadedTissue, LoadedTissues } from '../algorithm/Tissues.api';
import { CnsLimits } from '../calculators/cnsCalculator';
import { RebreatherOptions } from '../ccr/RebreatherOptions';
import { ConsumedGas } from '../consumption/consumptionByGas';
import { Diver } from '../consumption/Diver';
import { ReserveRules } from '../consumption/reserveStrategy';
import { Tank } from '../consumption/Tanks';
import { Segment } from '../depths/Segments';
import { HighestDensity } from '../gases/GasDensity';
import { Gas } from '../gases/Gases';
import {
    AirBreaksDto, CalculatedProfileDto, ConsumedDto, ConsumedGasDto, DensityDto, DiverDto, EventDto, GasDto,
    ITankBound, LoadedTissueDto, OptionsDto, RebreatherDto, SegmentDto, TankDto
} from './serialization.model';

/** Serialization used to store preferences and for communication with background workers */
export class DtoSerialization {
    /** Nitrogen and helium pressure of every compartment in one sample of packed tissues history */
    public static readonly valuesPerTissuesSample = Compartments.buhlmannZHL16C.length * 2;

    public static toTanks(source: TankDto[]): Tank[] {
        const result: Tank[] = [];
        source.forEach(tank => {
            const converted = new Tank(tank.size, tank.startPressure, 0);
            converted.id = tank.id;
            converted.gas.fO2 = tank.gas.fO2;
            converted.gas.fHe = tank.gas.fHe;
            // design gap, changing content of the gas does not fix the volumes
            converted.startPressure = tank.startPressure;
            result.push(converted);
        });

        return result;
    }

    public static fromTanks(tanks: ITankBound[]): TankDto[] {
        const result: TankDto[] = [];
        tanks.forEach(t => {
            const tank = t.tank;
            const serialized: TankDto = {
                id: tank.id,
                size: tank.size,
                workPressure: t.workingPressureBars,
                startPressure: tank.startPressure,
                gas: DtoSerialization.fromGas(tank.gas),
                enabled: t.enabled
            };
            result.push(serialized);
        });
        return result;
    }

    public static toConsumed(tanks: Tank[]): ConsumedDto[] {
        const result: ConsumedDto[] = [];
        for (let index = 0; index < tanks.length; index++) {
            const tank = tanks[index];
            const converted = {
                id: tank.id,
                consumedVolume: tank.consumedVolume,
                reserveVolume: tank.reserveVolume
            };
            result.push(converted);
        }

        return result;
    }

    public static fromConsumedGases(gases: ConsumedGas[]): ConsumedGasDto[] {
        return gases.map(g => ({
            gas: DtoSerialization.fromGas(g.gas),
            total: g.total,
            consumed: g.consumed,
            reserve: g.reserve
        }));
    }

    public static toConsumedGases(gases: ConsumedGasDto[]): ConsumedGas[] {
        return gases.map(g => {
            const gas = DtoSerialization.toGas(g.gas);
            return new ConsumedGas(gas, g.total, g.consumed, g.reserve);
        });
    }

    public static toSegments(source: SegmentDto[], tanks: Tank[]): Segment[] {
        const result: Segment[] = [];

        for (let index = 0; index < source.length; index++) {
            const loaded = source[index];
            // segment always has gas
            const gas = DtoSerialization.toGas(loaded.gas);
            const converted = new Segment(loaded.startDepth, loaded.endDepth, gas, loaded.duration);

            // tanks sent to the calculation can have gaps in ids, because disabled tanks are not sent
            converted.tank = tanks.find(t => t.id === loaded.tankId);

            result.push(converted);
        }

        return result;
    }

    public static fromSegments(plan: Segment[]): SegmentDto[] {
        const result: SegmentDto[] = [];
        plan.forEach(segment => {
            const tankId = segment.tank ? segment.tank.id : 0;
            const serialized: SegmentDto = {
                startDepth: segment.startDepth,
                endDepth: segment.endDepth,
                duration: segment.duration,
                tankId: tankId,
                gas: DtoSerialization.fromGas(segment.gas)
            };
            result.push(serialized);
        });
        return result;
    }

    public static toProfile(profile: CalculatedProfileDto, tanks: Tank[]): CalculatedProfile {
        const segments = DtoSerialization.toSegments(profile.segments, tanks);

        if(profile.errors.length > 0) {
            const errors = DtoSerialization.toEvents(profile.errors);
            return CalculatedProfileStatistics.fromStatisticsErrors(segments, errors.items);
        }

        const finalTissues = DtoSerialization.toTissues(profile.finalTissues);
        return CalculatedProfile.fromProfile(segments, finalTissues);
    }

    public static fromProfile(profile: CalculatedProfile): CalculatedProfileDto {
        const segments = DtoSerialization.fromSegments(profile.segments);

        return {
            segments: segments,
            finalTissues: DtoSerialization.fromTissues(profile.finalTissues),
            errors: DtoSerialization.fromEvents(profile.errors)
        };
    }

    public static toTissues(tissues: LoadedTissueDto[]): LoadedTissues {
        return tissues.map(t => ({
            pN2: t.pN2,
            pHe: t.pHe
        })) as LoadedTissues;
    }

    /**
     * Packs the tissues history to one array of numbers, which is transferred to and from the workers as one block of memory.
     * Transfer of the history as objects takes hundreds of milliseconds for long dives.
     * Every sample contains nitrogen and helium pressure of every compartment in order of the compartments.
     */
    public static packTissuesHistory(tissuesHistory: LoadedTissues[]): Float64Array {
        const packed = new Float64Array(tissuesHistory.length * DtoSerialization.valuesPerTissuesSample);
        let index = 0;

        for (const sample of tissuesHistory) {
            for (const tissue of sample) {
                packed[index++] = tissue.pN2;
                packed[index++] = tissue.pHe;
            }
        }

        return packed;
    }

    /** Reverse of packTissuesHistory */
    public static unpackTissuesHistory(packed: Float64Array): LoadedTissues[] {
        const samples = DtoSerialization.tissuesHistorySamples(packed);
        const tissuesHistory: LoadedTissues[] = [];

        for (let sample = 0; sample < samples; sample++) {
            const start = sample * DtoSerialization.valuesPerTissuesSample;
            const tissues: LoadedTissue[] = [];

            for (let index = start; index < start + DtoSerialization.valuesPerTissuesSample; index += 2) {
                tissues.push({ pN2: packed[index], pHe: packed[index + 1] });
            }

            tissuesHistory.push(tissues as LoadedTissues);
        }

        return tissuesHistory;
    }

    /** Count of samples in packed tissues history */
    public static tissuesHistorySamples(packed: Float64Array): number {
        return packed.length / DtoSerialization.valuesPerTissuesSample;
    }

    public static fromTissues(tissues: LoadedTissues): LoadedTissueDto[] {
        return tissues.map(t => ({
            pN2: t.pN2,
            pHe: t.pHe
        }));
    }

    public static toEvents(dto: EventDto[]): Events {
        const result = new Events();
        dto.forEach(d => {
            const e = Event.create(d.type, d.timeStamp, d.depth);
            e.message = d.message;
            e.value = d.value;

            if (d.gas) {
                e.gas = DtoSerialization.toGas(d.gas);
            }

            result.add(e);
        });
        return result;
    }

    public static fromEvents(events: Event[]): EventDto[] {
        const result: EventDto[] = [];
        events.forEach(e => {
            const dto: EventDto = {
                timeStamp: e.timeStamp,
                depth: e.depth,
                type: e.type,
                message: e.message,
                value: e.value,
            };

            if (e.gas) {
                dto.gas = DtoSerialization.fromGas(e.gas);
            }
            result.push(dto);
        });
        return result;
    }

    public static fromDiver(diver: Diver): DiverDto {
        return {
            rmv: diver.rmv,
            stressRmv: diver.stressRmv
        };
    }

    public static toDiver(dto: DiverDto): Diver {
        const diver = new Diver(dto.rmv, dto.stressRmv);
        return diver;
    }

    public static fromOptions(options: Options): OptionsDto {
        return {
            gfLow: options.gfLow,
            gfHigh: options.gfHigh,
            maxPpO2: options.maxPpO2,
            maxDecoPpO2: options.maxDecoPpO2,
            salinity: options.salinity,
            altitude: options.altitude,
            roundStopsToMinutes: options.roundStopsToMinutes,
            gasSwitchDuration: options.gasSwitchDuration,
            safetyStop: options.safetyStop,
            lastStopDepth: options.lastStopDepth,
            decoStopDistance: options.decoStopDistance,
            minimumAutoStopDepth: options.minimumAutoStopDepth,
            maxEND: options.maxEND,
            oxygenNarcotic: options.oxygenNarcotic,
            ascentSpeed6m: options.ascentSpeed6m,
            ascentSpeed50percTo6m: options.ascentSpeed50percTo6m,
            ascentSpeed50perc: options.ascentSpeed50perc,
            descentSpeed: options.descentSpeed,
            problemSolvingDuration: options.problemSolvingDuration,
            airBreaks: DtoSerialization.fromAirBreaks(options.airBreaks),
            rebreather: DtoSerialization.fromRebreather(options.rebreather),
            cnsLimits: options.cnsLimits,
            reserveStrategy: options.reserveStrategy
        };
    }

    public static toOptions(dto: OptionsDto): Options {
        const options = new Options(dto.gfLow, dto.gfHigh, dto.maxPpO2, dto.maxDecoPpO2, dto.salinity);
        options.altitude = dto.altitude;
        options.roundStopsToMinutes = dto.roundStopsToMinutes;
        options.gasSwitchDuration = dto.gasSwitchDuration;
        options.safetyStop = dto.safetyStop;
        options.lastStopDepth = dto.lastStopDepth;
        options.decoStopDistance = dto.decoStopDistance;
        options.minimumAutoStopDepth = dto.minimumAutoStopDepth;
        options.maxEND = dto.maxEND;
        options.oxygenNarcotic = dto.oxygenNarcotic;
        options.ascentSpeed6m = dto.ascentSpeed6m;
        options.ascentSpeed50percTo6m = dto.ascentSpeed50percTo6m;
        options.ascentSpeed50perc = dto.ascentSpeed50perc;
        options.descentSpeed = dto.descentSpeed;
        options.problemSolvingDuration = dto.problemSolvingDuration;
        options.cnsLimits = dto.cnsLimits || CnsLimits.noaa;
        options.reserveStrategy = ReserveRules.fit(dto.reserveStrategy);
        DtoSerialization.toAirBreaks(options.airBreaks, dto.airBreaks);
        DtoSerialization.toRebreather(options.rebreather, dto.rebreather);
        return options;
    }

    public static fromDensity(density: HighestDensity): DensityDto {
        return {
            gas: DtoSerialization.fromGas(density.gas),
            depth: density.depth,
            density: density.density
        };
    }

    public static toDensity(dto: DensityDto): HighestDensity {
        const gas = DtoSerialization.toGas(dto.gas);
        return new HighestDensity(gas, dto.depth, dto.density);
    }

    public static toGas(dto: GasDto): Gas {
        return new Gas(dto.fO2, dto.fHe);
    }

    public static fromGas(gas: Gas): GasDto {
        return {
            fO2: gas.fO2,
            fHe: gas.fHe
        };
    }

    private static fromAirBreaks(airBreaks: AirBreakOptions): AirBreaksDto {
        return {
            enabled: airBreaks.enabled,
            oxygenDuration: airBreaks.oxygenDuration,
            bottomGasDuration: airBreaks.bottomGasDuration
        };
    }

    private static fromRebreather(rebreather: RebreatherOptions): RebreatherDto {
        return {
            circuit: rebreather.circuit,
            metabolicO2: rebreather.metabolicO2,
            loopVolume: rebreather.loopVolume,
            injectionRatio: rebreather.injectionRatio,
            setpoint: rebreather.setpoint,
            o2Flow: rebreather.o2Flow,
            descentSetpoint: rebreather.descentSetpoint,
            bottomSetpoint: rebreather.bottomSetpoint,
            decoSetpoint: rebreather.decoSetpoint,
            setpointSwitchDepth: rebreather.setpointSwitchDepth
        };
    }

    private static toRebreather(rebreather: RebreatherOptions, rebreatherDto: RebreatherDto | undefined): void {
        if (rebreatherDto) {
            rebreather.circuit = rebreatherDto.circuit;
            rebreather.metabolicO2 = rebreatherDto.metabolicO2;
            rebreather.loopVolume = rebreatherDto.loopVolume;
            rebreather.injectionRatio = rebreatherDto.injectionRatio;
            rebreather.setpoint = rebreatherDto.setpoint ?? rebreather.setpoint;
            rebreather.o2Flow = rebreatherDto.o2Flow ?? rebreather.o2Flow;
            rebreather.descentSetpoint = rebreatherDto.descentSetpoint ?? rebreather.descentSetpoint;
            rebreather.bottomSetpoint = rebreatherDto.bottomSetpoint ?? rebreather.bottomSetpoint;
            rebreather.decoSetpoint = rebreatherDto.decoSetpoint ?? rebreather.decoSetpoint;
            rebreather.setpointSwitchDepth = rebreatherDto.setpointSwitchDepth ?? rebreather.setpointSwitchDepth;
        }
    }

    private static toAirBreaks(airBreaks: AirBreakOptions, airBreaksDto: AirBreaksDto | undefined) {
        if (airBreaksDto) {
            airBreaks.enabled = airBreaksDto.enabled;
            airBreaks.oxygenDuration = airBreaksDto.oxygenDuration;
            airBreaks.bottomGasDuration = airBreaksDto.bottomGasDuration;
        }
    }
}
