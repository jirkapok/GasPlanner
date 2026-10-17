import { Injectable } from '@angular/core';
import { Precision, ReserveStrategy } from 'scuba-physics';
import { OptionsService } from './options.service';
import { TanksService } from './tanks.service';
import { RangeConstants, UnitConversion } from './UnitConversion';
import { DepthsService } from './depths.service';
import { DiveSchedule, DiveSchedules } from './dive.schedules';
import { ApplicationSettingsService } from './ApplicationSettings';

@Injectable()
export class SettingsNormalizationService {
    constructor(
        private units: UnitConversion,
        private appSettings: ApplicationSettingsService,
        private schedules: DiveSchedules
    ) { }

    private get ranges(): RangeConstants {
        return this.units.ranges;
    }

    public apply(): void {
        this.applyToAppSettings();
        this.schedules.dives.forEach(d => this.applyDive(d));
    }

    public applyDive(dive: DiveSchedule): void {
        this.applyToOptions(dive.optionsService);
        this.normalizeTanks(dive.tanksService);
        this.normalizeSegments(dive.depths);
    }

    private applyToAppSettings(): void {
        const settings = this.appSettings.settings;
        const densityRounding = this.units.ranges.densityRounding;

        settings.maxGasDensity = this.fitUnit(
            v => this.units.fromGramPerLiter(v),
            v => this.units.toGramPerLiter(v),
            settings.maxGasDensity, this.units.ranges.maxDensity, densityRounding);

        settings.primaryTankReserve = this.fitPressureToRange(settings.primaryTankReserve, this.ranges.tankPressure);
        settings.stageTankReserve = this.fitPressureToRange(settings.stageTankReserve, this.ranges.tankPressure);
        settings.reserveStrategy = this.fitReserveStrategy(settings.reserveStrategy);
    }

    private fitReserveStrategy(strategy: ReserveStrategy): ReserveStrategy {
        const known = [ReserveStrategy.all, ReserveStrategy.half, ReserveStrategy.third];
        return known.includes(strategy) ? strategy : ReserveStrategy.all;
    }

    private applyToOptions(options: OptionsService): void {
        const oDiver = options.diverOptions;
        const rmvRounding = this.units.ranges.rmvRounding;
        options.diverOptions.rmv = this.fitUnit(v => this.units.fromLiter(v), v => this.units.toLiter(v),
            oDiver.rmv, this.units.ranges.diverRmv, rmvRounding);
        options.diverOptions.stressRmv = this.fitUnit(v => this.units.fromLiter(v), v => this.units.toLiter(v),
            oDiver.stressRmv, this.units.ranges.diverRmv, rmvRounding);
        this.applyOptionsCalculationValues(options);
        this.normalizeOptions(options);
    }

    private applyOptionsCalculationValues(options: OptionsService): void {
        const defaults = this.units.defaults;
        // options need to be in metrics only
        const targetOptions = options.getOptions();
        targetOptions.minimumAutoStopDepth = this.units.toMeters(defaults.autoStopLevel);
        // last stop depth and deco stop distance still need to fit to UI ranges.
    }

    private normalizeOptions(options: OptionsService): void {
        const altitudeRange = this.ranges.altitude;
        const speedRange = this.ranges.speed;
        options.altitude = this.fitUnit(u => u, v => v, options.altitude, altitudeRange);
        options.ascentSpeed50perc = this.fitUnit(u => u, v => v, options.ascentSpeed50perc, speedRange);
        options.ascentSpeed50percTo6m = this.fitUnit(u => u, v => v, options.ascentSpeed50percTo6m, speedRange);
        options.ascentSpeed6m = this.fitUnit(u => u, v => v, options.ascentSpeed6m, speedRange);
        options.descentSpeed = this.fitUnit(u => u, v => v, options.descentSpeed, speedRange);
        options.maxEND = this.fitUnit(u => u, v => v, options.maxEND, this.ranges.narcoticDepth);
        options.lastStopDepth = this.fitUnit(u => u, v => v, options.lastStopDepth, this.ranges.lastStopDepth);
        options.decoStopDistance = this.fitUnit(u => u, v => v, options.decoStopDistance, this.ranges.decoStopDistance);
        this.normalizeRebreather(options);
    }

    private normalizeRebreather(options: OptionsService): void {
        const rebreather = options.getOptions().rebreather;
        rebreather.injectionRatio = this.fitUnit(u => u, v => v, rebreather.injectionRatio, this.ranges.injectionRatio, 1);
        rebreather.metabolicO2 = this.fitUnit(v => this.units.fromLiter(v), v => this.units.toLiter(v),
            rebreather.metabolicO2, this.ranges.metabolicO2, this.units.ranges.rmvRounding);
        rebreather.setpoint = this.fitUnit(u => u, v => v, rebreather.setpoint, this.ranges.setpoint, 2);
        rebreather.o2Flow = this.fitUnit(v => this.units.fromLiter(v), v => this.units.toLiter(v),
            rebreather.o2Flow, this.ranges.o2Flow, this.units.ranges.rmvRounding);
        rebreather.loopVolume = this.fitUnit(v => this.units.fromLiter(v), v => this.units.toLiter(v),
            rebreather.loopVolume, this.ranges.loopVolume, this.units.ranges.rmvRounding);
        rebreather.descentSetpoint = this.fitUnit(u => u, v => v, rebreather.descentSetpoint, this.ranges.setpoint, 2);
        rebreather.bottomSetpoint = this.fitUnit(u => u, v => v, rebreather.bottomSetpoint, this.ranges.setpoint, 2);
        rebreather.decoSetpoint = this.fitUnit(u => u, v => v, rebreather.decoSetpoint, this.ranges.setpoint, 2);
        rebreather.setpointSwitchDepth = this.fitUnit(v => this.units.fromMeters(v), v => this.units.toMeters(v),
            rebreather.setpointSwitchDepth, this.ranges.setpointSwitchDepth);
    }

    private normalizeTanks(tanksService: TanksService): void {
        const tanks = tanksService.tanks;
        const defaultTanks = this.units.defaults.tanks;

        tanks.forEach(t => {
            const tank = t.tank;
            // otherwise loosing precision in metric, where the volume of compressed gas is even not relevant
            if(this.units.imperialUnits) {
                // not changing the size since units are already switched e.g. t.size === 0

                // reset only in case switching to imperial
                if(t.workingPressureBars === 0) {
                    const newWorkingPressure = defaultTanks.primary.workingPressure;
                    t.workingPressureBars = this.units.toBar(newWorkingPressure);
                }

                // may cause rounding of size, but this happens in when loading metric dive to imperial units
                t.workingPressureBars = this.fitPressureToRange(t.workingPressureBars, this.ranges.tankPressure);
            } else {
                t.workingPressureBars = 0;
            }

            // the rest (consumed and reserve) will be calculated
            t.startPressureBars = this.fitPressureToRange(tank.startPressure, this.ranges.tankPressure);
            t.sizeLiters = this.fitTankSizeToRange(tank.size, t.workingPressureBars, this.ranges.tankSize);
        });
    }

    private normalizeSegments(depthsService: DepthsService): void {
        const segments = depthsService.segments;
        // rounding to imperial units rounds 30 m to 98 ft.
        segments.forEach(s => {
            s.startDepth = this.fitLengthToRange(s.startDepth, this.ranges.depth);
            s.endDepth = this.fitLengthToRange(s.endDepth, this.ranges.depth);
        });

        // fixes start depth back to surface after moved to UI range.
        depthsService.fixDepths();
    }

    private fitLengthToRange(meters: number, uiRange: [number, number]): number {
        return this.fitUnit(v => this.units.fromMeters(v), v => this.units.toMeters(v), meters, uiRange);
    }

    private fitPressureToRange(bars: number, uiRange: [number, number]): number {
        return this.fitUnit(v => this.units.fromBar(v), v => this.units.toBar(v), bars, uiRange);
    }

    private fitTankSizeToRange(litersSize: number, workingPressureBars: number, uiRange: [number, number]): number {
        return this.fitUnit(v => this.units.fromTankLiters(v, workingPressureBars),
            v => this.units.toTankLiters(v, workingPressureBars),
            litersSize, uiRange, 1);
    }

    /** Ranges are in UI units, we are rounding for the UI */
    private fitUnit(fromMetric: (v: number) => number, toMetric: (v: number) => number,
        metricValue: number, uiRange: [number, number], precision: number = 0): number {
        let newValue = fromMetric(metricValue);
        newValue = Precision.round(newValue, precision);
        newValue = this.fitToRange(newValue, uiRange[0], uiRange[1]);
        return toMetric(newValue);
    }

    private fitToRange(current: number, minimum: number, maximum: number): number {
        if (current > maximum) {
            return maximum;
        }

        if (current < minimum) {
            return minimum;
        }

        return current;
    }
}
