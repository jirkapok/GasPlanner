import { OptionDefaults } from '../algorithm/Options';
import { CnsLimits } from '../calculators/cnsCalculator';
import { ReserveStrategy } from '../consumption/reserveStrategy';
import { AirBreaksDto, DiverDto, OptionsDto, RebreatherDto, SegmentDto, TankDto } from './serialization.model';

/** One dive as shared by url, all values in metric */
export interface ShareDiveDto {
    tanks: TankDto[];
    plan: SegmentDto[];
    diver: DiverDto;
    options: OptionsDto;
    /** only for rebreathers */
    rebreather?: RebreatherDto;
    /** only for repetitive dives, in seconds */
    surfaceInterval?: number;
    /** only for custom value, in seconds since start of the dive */
    rockBottomTime?: number;
}

export interface ShareViewDto {
    isComplex: boolean;
    imperialUnits: boolean;
}

/** Encodes dive to the url query of the application */
export class ShareUrlEncoder {
    public static toQuery(dive: ShareDiveDto, view: ShareViewDto): string {
        const appOptions = `${ShareUrlEncoder.toBoolean(view.isComplex)},${ShareUrlEncoder.toBoolean(view.imperialUnits)}`;
        return `${ShareUrlEncoder.toDiveQuery(dive)}&ao=${appOptions}`;
    }

    /** Without the application view options */
    public static toDiveQuery(dive: ShareDiveDto): string {
        const tanksParam = dive.tanks.map(t => ShareUrlEncoder.toTankParam(t)).join(',');
        const depthsParam = dive.plan.map(s => `${s.startDepth}-${s.endDepth}-${s.duration}-${s.tankId}`).join(',');
        const diParam = `${dive.diver.rmv},${dive.diver.stressRmv}`;
        const optionsParam = ShareUrlEncoder.toOptionsParam(dive.options);
        let result = `t=${tanksParam}&de=${depthsParam}&di=${diParam}&o=${optionsParam}`;

        if (dive.rebreather !== undefined) {
            result += `&r=${ShareUrlEncoder.toRebreatherParam(dive.rebreather)}`;
        }

        if (dive.surfaceInterval !== undefined) {
            result += `&si=${dive.surfaceInterval}`;
        }

        if (dive.rockBottomTime !== undefined) {
            result += `&rb=${dive.rockBottomTime}`;
        }

        return result;
    }

    private static toBoolean(value: boolean): string {
        return value ? '1' : '0';
    }

    private static toTankParam(tank: TankDto): string {
        // only disabled tanks are marked to keep the url short and old urls valid
        const enabledParam = tank.enabled === false ? '-0' : '';
        return `${tank.id}-${tank.size}-${tank.workPressure}-${tank.startPressure}-${tank.gas.fO2}-${tank.gas.fHe}${enabledParam}`;
    }

    private static toOptionsParam(o: OptionsDto): string {
        const oxygenNarcotic = ShareUrlEncoder.toBoolean(o.oxygenNarcotic);
        const roundStopsToMinutes = ShareUrlEncoder.toBoolean(o.roundStopsToMinutes);
        const airBreaks = ShareUrlEncoder.toAirBreakParams(o.airBreaks);

        return `${o.altitude},` +
            `${o.ascentSpeed50perc},${o.ascentSpeed50percTo6m},${o.ascentSpeed6m},` +
            `${o.decoStopDistance},${o.descentSpeed},${o.gasSwitchDuration},` +
            `${o.gfHigh},${o.gfLow},${o.lastStopDepth},${o.maxDecoPpO2},${o.maxEND},` +
            `${o.maxPpO2},${o.minimumAutoStopDepth},${oxygenNarcotic},${o.problemSolvingDuration},` +
            `${roundStopsToMinutes},${o.safetyStop},${o.salinity},` +
            `${airBreaks},${o.cnsLimits ?? CnsLimits.noaa},${o.reserveStrategy ?? ReserveStrategy.all}`;
    }

    private static toAirBreakParams(airBreaks: AirBreaksDto = {
        enabled: true,
        oxygenDuration: OptionDefaults.airBreakOxygenDuration,
        bottomGasDuration: OptionDefaults.airBreakBottomGasDuration
    }): string {
        const enabled = ShareUrlEncoder.toBoolean(airBreaks.enabled);
        return `${enabled},${airBreaks.oxygenDuration},${airBreaks.bottomGasDuration}`;
    }

    private static toRebreatherParam(rebreather: RebreatherDto): string {
        // all values for every rebreather, so the indexes stay stable
        return `${rebreather.circuit},${rebreather.injectionRatio},${rebreather.metabolicO2},` +
            `${rebreather.o2Flow},${rebreather.loopVolume},${rebreather.setpoint},` +
            `${rebreather.descentSetpoint},${rebreather.bottomSetpoint},${rebreather.decoSetpoint},${rebreather.setpointSwitchDepth}`;
    }
}
