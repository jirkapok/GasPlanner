import { Injectable } from '@angular/core';
import { UnitConversion } from './UnitConversion';
import { AppSettings } from './models';
import { Consumption, GasDensity, ReserveRules, ReserveStrategy } from 'scuba-physics';
import { AppOptionsDto } from './serialization.model';

@Injectable()
export class ApplicationSettingsService {
    public appSettings = new AppSettings();

    constructor(private units: UnitConversion) {
    }

    /** in metric **/
    public get settings(): AppSettings {
        return this.appSettings;
    }

    /** in current units **/
    public get maxGasDensity(): number {
        return this.units.fromGramPerLiter(this.appSettings.maxGasDensity);
    }

    public get primaryTankReserve(): number {
        return this.units.fromBar(this.appSettings.primaryTankReserve);
    }

    public get stageTankReserve(): number {
        return this.units.fromBar(this.appSettings.stageTankReserve);
    }

    public get reserveStrategy(): ReserveStrategy {
        return this.appSettings.reserveStrategy;
    }

    /** Turn pressure and time are relevant only, if the diver needs to return */
    public get needsReturn(): boolean {
        return this.appSettings.reserveStrategy !== ReserveStrategy.all;
    }

    /** in current units **/
    public get defaultMaxGasDensity(): number {
        return this.units.fromGramPerLiter(GasDensity.recommendedMaximum);
    }

    public get defaultPrimaryTankReserve(): number {
        return this.units.fromBar(Consumption.defaultPrimaryReserve);
    }

    public get defaultStageTankReserve(): number {
        return this.units.fromBar(Consumption.defaultStageReserve);
    }

    public get icdIgnored(): boolean {
        return this.appSettings.icdIgnored;
    }

    public get densityIgnored(): boolean {
        return this.appSettings.densityIgnored;
    }

    public get noDecoIgnored(): boolean {
        return this.appSettings.noDecoIgnored;
    }

    public get missingAirBreakIgnored(): boolean {
        return this.appSettings.missingAirBreakIgnored;
    }

    public set maxGasDensity(value: number) {
        this.appSettings.maxGasDensity = this.units.toGramPerLiter(value);
    }

    public set primaryTankReserve(newValue: number) {
        this.appSettings.primaryTankReserve = this.units.toBar(newValue);
    }

    public set stageTankReserve(newValue: number) {
        this.appSettings.stageTankReserve = this.units.toBar(newValue);
    }

    public set reserveStrategy(newValue: ReserveStrategy) {
        this.appSettings.reserveStrategy = newValue;
    }

    public set icdIgnored(newValue: boolean) {
        this.appSettings.icdIgnored = newValue;
    }

    public set densityIgnored(newValue: boolean) {
        this.appSettings.densityIgnored = newValue;
    }

    public set noDecoIgnored(newValue: boolean) {
        this.appSettings.noDecoIgnored = newValue;
    }

    public set missingAirBreakIgnored(newValue: boolean) {
        this.appSettings.missingAirBreakIgnored = newValue;
    }

    public loadFrom(source: AppOptionsDto): void {
        this.settings.maxGasDensity = source.maxDensity || GasDensity.recommendedMaximum;
        this.settings.primaryTankReserve = source.primaryTankReserve || Consumption.defaultPrimaryReserve;
        this.settings.stageTankReserve = source.stageTankReserve || Consumption.defaultStageReserve;
        this.settings.reserveStrategy = ReserveRules.fit(source.reserveStrategy);
        this.settings.icdIgnored = source.icdIgnored || false;
        this.settings.densityIgnored = source.densityIgnored || false;
        this.settings.noDecoIgnored = source.noDecoIgnored || false;
        this.settings.missingAirBreakIgnored = source.missingAirBreakIgnored || false;
    }
}
