import { Injectable, signal } from '@angular/core';
import { UnitConversion } from './UnitConversion';
import { AppSettings } from './models';
import { CertificationLimits, Consumption, GasDensity } from 'scuba-physics';
import { AppOptionsDto } from './serialization.model';

@Injectable()
export class ApplicationSettingsService {
    public appSettings = new AppSettings();
    /** Certifications are read by OnPush views (UI hiding), increased by each certification write */
    private readonly _certificationsVersion = signal(0);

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

    /** limits of the diver certification, metric, deco time in seconds */
    public get certificationLimits(): CertificationLimits {
        this._certificationsVersion();
        return this.appSettings.certificationLimits;
    }

    public get hideBeyondCertifications(): boolean {
        this._certificationsVersion();
        return this.appSettings.hideBeyondCertifications;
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

    public set certificationLimits(newValue: CertificationLimits) {
        this.appSettings.certificationLimits = newValue;
        this.certificationsChanged();
    }

    public set hideBeyondCertifications(newValue: boolean) {
        this.appSettings.hideBeyondCertifications = newValue;
        this.certificationsChanged();
    }

    /** copies only the known fields, the stored data may come from other versions */
    private static knownLimits(source?: CertificationLimits): CertificationLimits {
        const result: CertificationLimits = {};
        if (source?.maxDepth !== undefined) {
            result.maxDepth = source.maxDepth;
        }
        if (source?.maxDecoTime !== undefined) {
            result.maxDecoTime = source.maxDecoTime;
        }
        if (source?.gasLimit !== undefined) {
            result.gasLimit = source.gasLimit;
        }
        if (source?.ccrAllowed !== undefined) {
            result.ccrAllowed = source.ccrAllowed;
        }
        return result;
    }

    public loadFrom(source: AppOptionsDto): void {
        this.settings.maxGasDensity = source.maxDensity || GasDensity.recommendedMaximum;
        this.settings.primaryTankReserve = source.primaryTankReserve || Consumption.defaultPrimaryReserve;
        this.settings.stageTankReserve = source.stageTankReserve || Consumption.defaultStageReserve;
        this.settings.icdIgnored = source.icdIgnored || false;
        this.settings.densityIgnored = source.densityIgnored || false;
        this.settings.noDecoIgnored = source.noDecoIgnored || false;
        this.settings.missingAirBreakIgnored = source.missingAirBreakIgnored || false;
        this.settings.certificationLimits = ApplicationSettingsService.knownLimits(source.certificationLimits);
        this.settings.hideBeyondCertifications = source.hideBeyondCertifications ?? true;
        this.certificationsChanged();
    }

    private certificationsChanged(): void {
        this._certificationsVersion.update(v => v + 1);
    }
}
