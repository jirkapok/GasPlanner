import { Injectable } from '@angular/core';
import {
    CircuitType, GasNames, Precision, SegmentRecord, UddfBuehlmann, UddfDive,
    UddfDocument, UddfMix, UddfTankData, UddfUnits, WaypointsConverter
} from 'scuba-physics';
import pkg from '../../../../../../package.json';
import { DiveSchedule, DiveSchedules } from '../dive.schedules';
import { Preferences } from '../preferences';
import { DiveDto, GasDto } from '../serialization.model';
import { UddfXmlWriter } from './uddf-xml.writer';
import { FileTransferService } from './file-transfer.service';

/** Builds UDDF files from the planned dives (spec §4). */
@Injectable()
export class UddfExportService {
    public static readonly mimeType = 'application/xml';
    private static readonly generatorName = 'Dugong Gas Planner';
    private static readonly generatorType = 'logbook';
    private static readonly diveModes = new Map<CircuitType, string>([
        [CircuitType.oc, 'opencircuit'],
        [CircuitType.pscr, 'semiclosedcircuit'],
        [CircuitType.mccr, 'closedcircuit'],
        [CircuitType.eccr, 'closedcircuit']
    ]);

    constructor(
        private schedules: DiveSchedules,
        private preferences: Preferences,
        private fileTransfer: FileTransferService
    ) { }

    /** The selected dive has calculated profile without errors (D11) */
    public get canExport(): boolean {
        return UddfExportService.exportable(this.schedules.selected);
    }

    /** More than one dive and all of them have calculated profile without errors */
    public get canExportAll(): boolean {
        return this.schedules.length > 1 && this.schedules.dives.every(d => UddfExportService.exportable(d));
    }

    private static exportable(dive: DiveSchedule): boolean {
        const result = dive.diveResult;
        return result.profileCalculated && !result.failed && !result.notEnoughTime && result.profile.length > 0;
    }

    private static mix(gas: GasDto): UddfMix {
        return {
            id: UddfUnits.mixId(gas.fO2, gas.fHe),
            name: GasNames.nameFor(gas.fO2, gas.fHe),
            o2: gas.fO2,
            he: gas.fHe
        };
    }

    private static decoModel(dto: DiveDto): UddfBuehlmann {
        const low = Precision.round(dto.options.gfLow * 100);
        const high = Precision.round(dto.options.gfHigh * 100);
        return { id: `dugong-gf-${low}-${high}`, gfLow: dto.options.gfLow, gfHigh: dto.options.gfHigh };
    }

    private static tanks(dto: DiveDto): UddfTankData[] {
        const consumption = UddfUnits.litersPerMinuteToCubicMetersPerSecond(dto.diver.rmv);
        return dto.tanks.map(t => ({
            id: `tank-${t.id}`,
            mixRef: UddfUnits.mixId(t.gas.fO2, t.gas.fHe),
            volume: UddfUnits.litersToCubicMeters(t.size),
            pressureBegin: UddfUnits.barToPascal(t.startPressure),
            consumption
        }));
    }

    private static registerMix(mixes: Map<string, UddfMix>, gas: GasDto): void {
        const mix = UddfExportService.mix(gas);
        if (!mixes.has(mix.id)) {
            mixes.set(mix.id, mix);
        }
    }

    private static fileDate(): string {
        const now = new Date();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        return `${now.getFullYear()}-${month}-${day}`;
    }

    public exportSelected(): string {
        return this.export([this.schedules.selected]);
    }

    public exportAll(): string {
        return this.export(this.schedules.dives);
    }

    public selectedFileName(): string {
        return `dugong-${UddfExportService.fileDate()}-dive${this.schedules.selected.id}.uddf`;
    }

    public allFileName(): string {
        return `dugong-${UddfExportService.fileDate()}-all.uddf`;
    }

    public async downloadSelected(): Promise<void> {
        await this.fileTransfer.download(this.exportSelected(), this.selectedFileName(), UddfExportService.mimeType);
    }

    public async downloadAll(): Promise<void> {
        await this.fileTransfer.download(this.exportAll(), this.allFileName(), UddfExportService.mimeType);
    }

    private export(dives: DiveSchedule[]): string {
        const mixes = new Map<string, UddfMix>();
        const decoModels = new Map<string, UddfBuehlmann>();
        const uddfDives = dives.map(dive => this.toUddfDive(dive, mixes, decoModels));
        const doc: UddfDocument = {
            generator: {
                name: UddfExportService.generatorName,
                type: UddfExportService.generatorType,
                version: pkg.version,
                datetime: new Date().toISOString()
            },
            mixes: Array.from(mixes.values()),
            decoModels: Array.from(decoModels.values()),
            dives: uddfDives
        };
        return UddfXmlWriter.write(doc);
    }

    private toUddfDive(dive: DiveSchedule, mixes: Map<string, UddfMix>, decoModels: Map<string, UddfBuehlmann>): UddfDive {
        const dto = this.preferences.toDiveFrom(dive);
        const records: SegmentRecord[] = dive.diveResult.profile.map(s => {
            const gas = { fO2: s.gas.fO2, fHe: s.gas.fHe };
            UddfExportService.registerMix(mixes, gas);
            return { startDepth: s.startDepth, endDepth: s.endDepth, duration: s.duration, mixId: UddfUnits.mixId(gas.fO2, gas.fHe) };
        });
        dto.tanks.forEach(t => UddfExportService.registerMix(mixes, t.gas));
        const decoModel = UddfExportService.decoModel(dto);
        decoModels.set(decoModel.id, decoModel);
        const waypoints = WaypointsConverter.fromSegments(records);
        const uddfDive: UddfDive = {
            id: `dive-${dive.id}`,
            tanks: UddfExportService.tanks(dto),
            plannedProfile: waypoints,
            samples: waypoints.map(w => ({ ...w })),
            diveMode: UddfExportService.diveModes.get(dive.circuit) ?? 'opencircuit',
            decoModelRef: decoModel.id,
            altitude: dto.options.altitude,
            applicationData: JSON.stringify(dto)
        };

        if (dto.surfaceInterval !== undefined) {
            uddfDive.surfaceInterval = dto.surfaceInterval;
        }

        return uddfDive;
    }
}
