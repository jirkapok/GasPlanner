import {
    GasTankMapper, Precision, ProfileClassifier, SegmentRecord, Tank,
    UddfDive, UddfDocument, UddfUnits, UddfWaypoint, WaypointsConverter
} from 'scuba-physics';
import { DiveDto, DiverDto, GasDto, OptionsDto, SegmentDto, TankDto } from '../serialization.model';

/** Result of conversion of one UDDF dive, keys are ngx-translate keys */
export interface ConvertedDive {
    dive?: DiveDto;
    skipped?: string;
    warnings: string[];
}

/** Values not available in foreign files */
export interface DiveDefaults {
    options: OptionsDto;
    diver: DiverDto;
}

/** Converts UDDF dives to planner dives, applying the import order of spec §4.4. */
export class UddfDiveConverter {
    private static readonly openCircuit = 'opencircuit';
    private static readonly airMixId = 'dugong-air';
    private readonly mixes = new Map<string, GasDto>();
    private readonly percentMixes = new Set<string>();
    private readonly invalidMixes = new Set<string>();

    constructor(private doc: UddfDocument, private defaults: DiveDefaults) {
        doc.mixes.forEach(mix => {
            const o2 = UddfUnits.normalizeFraction(mix.o2);
            const he = UddfUnits.normalizeFraction(mix.he);
            this.mixes.set(mix.id, { fO2: o2.fraction, fHe: he.fraction });

            if (o2.wasPercent || he.wasPercent) {
                this.percentMixes.add(mix.id);
            }

            if (o2.fraction + he.fraction > 1 || o2.fraction <= 0) {
                this.invalidMixes.add(mix.id);
            }
        });
    }

    private static isDiveDto(value: unknown): value is DiveDto {
        const dto = value as DiveDto;
        return !!dto && typeof dto === 'object' &&
            typeof dto.options === 'object' && typeof dto.diver === 'object' &&
            Array.isArray(dto.tanks) && Array.isArray(dto.plan);
    }

    private static parseApplicationData(json: string): DiveDto | undefined {
        try {
            const parsed: unknown = JSON.parse(json);
            return UddfDiveConverter.isDiveDto(parsed) ? parsed : undefined;
        } catch {
            return undefined;
        }
    }

    private static skip(key: string, warnings: string[]): ConvertedDive {
        return { skipped: key, warnings };
    }

    public convert(dive: UddfDive): ConvertedDive {
        const warnings: string[] = [];

        if (dive.applicationData) {
            const dugong = UddfDiveConverter.parseApplicationData(dive.applicationData);
            if (dugong) {
                return { dive: dugong, warnings };
            }

            warnings.push('uddf.corruptApplicationData');
        }

        return this.convertStandard(dive, warnings);
    }

    private convertStandard(dive: UddfDive, warnings: string[]): ConvertedDive {
        const profile = dive.plannedProfile ?? dive.samples ?? [];
        if (profile.length < 2) {
            return UddfDiveConverter.skip('uddf.noProfile', warnings);
        }

        if (dive.diveMode && dive.diveMode !== UddfDiveConverter.openCircuit) {
            return UddfDiveConverter.skip('uddf.unsupportedDiveMode', warnings);
        }

        if (ProfileClassifier.classify(profile, this.doc.generator.type).kind === 'log') {
            return UddfDiveConverter.skip('uddf.logNotSupported', warnings);
        }

        const referenced = this.referencedMixes(dive, profile);
        if (referenced.some(id => !this.mixes.has(id) && id !== UddfDiveConverter.airMixId)) {
            return UddfDiveConverter.skip('uddf.brokenReference', warnings);
        }

        if (referenced.some(id => this.invalidMixes.has(id))) {
            return UddfDiveConverter.skip('uddf.invalidMix', warnings);
        }

        if (referenced.some(id => this.percentMixes.has(id))) {
            warnings.push('uddf.percentFraction');
        }

        const records = WaypointsConverter.toSegments(profile, this.startMix(dive, profile), true);
        if (records.length === 0) {
            return UddfDiveConverter.skip('uddf.noProfile', warnings);
        }

        return { dive: this.toDive(dive, records, warnings), warnings };
    }

    private toDive(dive: UddfDive, records: SegmentRecord[], warnings: string[]): DiveDto {
        const usedMixes = [...new Set(records.map(r => r.mixId))];
        const mapping = GasTankMapper.map(dive.tanks, usedMixes);
        mapping.warnings.forEach(w => warnings.push(`uddf.${w}`));
        const defaultTank = Tank.createDefault();
        let pressureMissing = false;

        const tanks: TankDto[] = mapping.tanks.map((tank, index) => {
            pressureMissing ||= !tank.created && tank.pressureBegin === undefined;
            return {
                id: index + 1,
                size: tank.volume ? Precision.roundTwoDecimals(UddfUnits.cubicMetersToLiters(tank.volume)) : defaultTank.size,
                workPressure: 0,
                startPressure: tank.pressureBegin ? Precision.round(UddfUnits.pascalToBar(tank.pressureBegin), 1) :
                    defaultTank.startPressure,
                gas: this.gas(tank.mixId)
            };
        });

        if (pressureMissing) {
            warnings.push('uddf.tankPressureMissing');
        }

        const plan: SegmentDto[] = records.map(r => ({
            startDepth: r.startDepth,
            endDepth: r.endDepth,
            duration: r.duration,
            tankId: (mapping.tankIndexByMix.get(r.mixId) ?? 0) + 1,
            gas: this.gas(r.mixId)
        }));

        const result: DiveDto = {
            options: this.options(dive),
            diver: this.diver(dive),
            tanks,
            plan
        };

        if (dive.surfaceInterval !== undefined) {
            result.surfaceInterval = dive.surfaceInterval;
        }

        return result;
    }

    private options(dive: UddfDive): OptionsDto {
        // foreign dives are always open circuit
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { rebreather, ...options } = this.defaults.options;
        const decoModel = this.doc.decoModels.find(m => m.id === dive.decoModelRef);
        if (decoModel) {
            options.gfLow = decoModel.gfLow;
            options.gfHigh = decoModel.gfHigh;
        }

        if (dive.altitude !== undefined) {
            options.altitude = dive.altitude;
        }

        return options;
    }

    private diver(dive: UddfDive): DiverDto {
        const diver = { ...this.defaults.diver };
        const consumptions = [...new Set(dive.tanks.map(t => t.consumption))];
        const consumption = consumptions[0];
        if (consumptions.length === 1 && consumption) {
            diver.rmv = Precision.roundTwoDecimals(UddfUnits.cubicMetersPerSecondToLitersPerMinute(consumption));
        }

        return diver;
    }

    private gas(mixId: string): GasDto {
        const gas = this.mixes.get(mixId) ?? { fO2: 0.209, fHe: 0 };
        return { fO2: gas.fO2, fHe: gas.fHe };
    }

    /** Falls back to the first tank mix, then to air (spec §2.2) */
    private startMix(dive: UddfDive, profile: UddfWaypoint[]): string {
        return profile[0].switchMix ?? dive.tanks.find(t => t.mixRef)?.mixRef ?? UddfDiveConverter.airMixId;
    }

    private referencedMixes(dive: UddfDive, profile: UddfWaypoint[]): string[] {
        const fromProfile = profile.filter(w => w.switchMix).map(w => w.switchMix as string);
        const fromTanks = dive.tanks.filter(t => t.mixRef).map(t => t.mixRef as string);
        return [...new Set([...fromProfile, ...fromTanks, this.startMix(dive, profile)])];
    }
}
