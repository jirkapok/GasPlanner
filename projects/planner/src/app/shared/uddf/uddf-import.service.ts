import { Injectable, signal } from '@angular/core';
import { UddfDocument } from 'scuba-physics';
import { DiveSchedule, DiveSchedules } from '../dive.schedules';
import { Preferences } from '../preferences';
import { PreferencesStore } from '../preferencesStore';
import { ViewSwitchService } from '../viewSwitchService';
import { UnitConversion } from '../UnitConversion';
import { SubViewStorage } from '../subViewStorage';
import { PlanValidation } from '../PlanValidation';
import { AppOptionsDto, DiveDto } from '../serialization.model';
import { ProfileComparatorService } from '../diff/profileComparatorService';
import { Logger } from '../Logger';
import { UddfReadError, UddfXmlReader } from './uddf-xml.reader';
import { DiveDefaults, UddfDiveConverter } from './uddf-dive.converter';
import { FileTransferService, FileTooLargeError } from './file-transfer.service';

/** One line of the import report, key is ngx-translate key */
export interface ReportLine {
    /** 1 based index of the dive in the file */
    diveIndex: number;
    key: string;
    params?: Record<string, unknown>;
}

export interface UddfImportReport {
    imported: number;
    skipped: ReportLine[];
    warnings: ReportLine[];
    /** ngx-translate key of the reason, why nothing was imported from the file */
    error?: string;
}

/** Imports UDDF dives as new dives (spec §4.4, §7). */
@Injectable()
export class UddfImportService {
    // the report is set after the file is read asynchronously
    private readonly _report = signal<UddfImportReport | undefined>(undefined);

    constructor(
        private schedules: DiveSchedules,
        private preferences: Preferences,
        private store: PreferencesStore,
        private viewSwitch: ViewSwitchService,
        private units: UnitConversion,
        private viewStore: SubViewStorage,
        private fileTransfer: FileTransferService,
        private comparator: ProfileComparatorService
    ) { }

    /** Last import result, undefined if there is nothing to show */
    public get report(): UddfImportReport | undefined {
        return this._report();
    }

    private static failed(key: string): UddfImportReport {
        return { imported: 0, skipped: [], warnings: [], error: key };
    }

    public hideReport(): void {
        this._report.set(undefined);
    }

    public async importFile(file: File): Promise<UddfImportReport> {
        try {
            const xml = await this.fileTransfer.readText(file);
            return this.import(xml);
        } catch (error) {
            const key = error instanceof FileTooLargeError ? error.key : 'uddf.readFailed';
            Logger.warn(`UDDF import failed: ${key}`);
            return this.publish(UddfImportService.failed(key));
        }
    }

    public import(xml: string): UddfImportReport {
        let doc: UddfDocument;
        try {
            doc = UddfXmlReader.read(xml);
        } catch (error) {
            const key = error instanceof UddfReadError ? error.key : 'uddf.notUddf';
            Logger.warn(`UDDF import failed: ${key}`);
            return this.publish(UddfImportService.failed(key));
        }

        const report: UddfImportReport = { imported: 0, skipped: [], warnings: [] };
        const accepted = this.convert(doc, report);

        try {
            this.load(accepted.dives, accepted.needsComplex);
        } catch (error) {
            Logger.warn(`UDDF import failed: ${String(error)}`);
            return this.publish(UddfImportService.failed('uddf.invalidDive'));
        }

        report.imported = accepted.dives.length;
        return this.publish(report);
    }

    private convert(doc: UddfDocument, report: UddfImportReport): { dives: DiveDto[]; needsComplex: boolean } {
        const appOptions = this.preferences.toPreferences().options;
        const converter = new UddfDiveConverter(doc, this.defaults());
        const dives: DiveDto[] = [];
        let needsComplex = false;

        doc.dives.forEach((uddfDive, index) => {
            const diveIndex = index + 1;
            try {
                const converted = converter.convert(uddfDive);
                converted.warnings.forEach(key => report.warnings.push({ diveIndex, key }));

                if (!converted.dive) {
                    report.skipped.push({ diveIndex, key: converted.skipped ?? 'uddf.noProfile' });
                    return;
                }

                const dive = converted.dive;
                this.fixWorkingPressure(dive);

                if (!this.isValid(dive, appOptions, true)) {
                    report.skipped.push({ diveIndex, key: 'uddf.invalidDive' });
                    return;
                }

                needsComplex ||= !this.isValid(dive, appOptions, false);
                dives.push(dive);
            } catch (error) {
                // broken file content never aborts import of the other dives
                Logger.warn(`UDDF dive ${diveIndex} skipped: ${String(error)}`);
                report.skipped.push({ diveIndex, key: 'uddf.invalidDive' });
            }
        });

        return { dives, needsComplex };
    }

    private load(dives: DiveDto[], needsComplex: boolean): void {
        if (dives.length === 0) {
            return;
        }

        // switching to simple view would reduce all dives, so never switch back
        if (needsComplex && !this.viewSwitch.isComplex) {
            this.viewSwitch.isComplex = true;
        }

        const previous = this.schedules.selected.index;
        const firstImported = this.schedules.length;
        const added: DiveSchedule[] = [];

        try {
            dives.forEach(dive => added.push(this.preferences.addLoaded(dive)));
        } catch (error) {
            // don't leave partially imported dives
            added.forEach(dive => this.schedules.remove(dive));
            this.schedules.setSelectedIndex(previous);
            throw error;
        }

        // order matters, since first update main view and second enforces save preferences
        this.viewStore.setSelectedDive(firstImported);
        this.schedules.setSelectedIndex(firstImported);
        this.store.save();
        this.comparator.compare(previous, firstImported);
    }

    private defaults(): DiveDefaults {
        const selected = this.preferences.toDiveFrom(this.schedules.selected);
        return { options: selected.options, diver: selected.diver };
    }

    /** Validation requires working pressure only in imperial units */
    private fixWorkingPressure(dive: DiveDto): void {
        const imperial = this.units.imperialUnits;
        dive.tanks.forEach(tank => {
            if (!imperial) {
                tank.workPressure = 0;
            } else if (tank.workPressure === 0) {
                tank.workPressure = tank.startPressure;
            }
        });
    }

    private isValid(dive: DiveDto, appOptions: AppOptionsDto, isComplex: boolean): boolean {
        const validation = new PlanValidation(this.units.imperialUnits);
        return validation.validate({ options: { ...appOptions, isComplex }, dives: [dive] });
    }

    private publish(report: UddfImportReport): UddfImportReport {
        this._report.set(report);
        return report;
    }
}
