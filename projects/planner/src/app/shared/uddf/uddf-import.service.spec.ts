import { TestBed } from '@angular/core/testing';
import { DiveSchedule, DiveSchedules } from '../dive.schedules';
import { Preferences } from '../preferences';
import { ViewSwitchService } from '../viewSwitchService';
import { ProfileComparatorService } from '../diff/profileComparatorService';
import { DiveDto } from '../serialization.model';
import { UddfExportService } from './uddf-export.service';
import { UddfImportService } from './uddf-import.service';
import { FileTransferService } from './file-transfer.service';
import { UddfTesting, uddfTestingProviders } from './uddf.testing';
import {
    mixedPlanAndLog, notXml, onePlan, plannedProfile, shearwaterLike, subsurfaceLike32
} from './fixtures/uddf.fixtures';

describe('UddfImportService', () => {
    let sut: UddfImportService;
    let exporter: UddfExportService;
    let schedules: DiveSchedules;
    let preferences: Preferences;

    const toDto = (dive: DiveSchedule): DiveDto => preferences.toDiveFrom(dive);

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [...uddfTestingProviders, UddfExportService, UddfImportService, ProfileComparatorService]
        });

        localStorage.clear();
        sut = TestBed.inject(UddfImportService);
        exporter = TestBed.inject(UddfExportService);
        schedules = TestBed.inject(DiveSchedules);
        preferences = TestBed.inject(Preferences);
    });

    describe('Dugong round trip', () => {
        it('restores simple dive', () => {
            UddfTesting.simpleDive(schedules.selected);
            const report = sut.import(exporter.exportSelected());

            expect(report.imported).toBe(1);
            expect(toDto(schedules.dives[1])).toEqual(toDto(schedules.dives[0]));
        });

        it('restores trimix multi gas dive', () => {
            UddfTesting.trimixDive(schedules.selected);
            sut.import(exporter.exportSelected());

            expect(toDto(schedules.dives[1])).toEqual(toDto(schedules.dives[0]));
        });

        it('switches to complex view for multi gas dive', () => {
            UddfTesting.trimixDive(schedules.selected);
            sut.import(exporter.exportSelected());

            expect(TestBed.inject(ViewSwitchService).isComplex).toBe(true);
        });

        it('restores repetitive dives', () => {
            UddfTesting.simpleDive(schedules.selected);
            const second = schedules.add();
            second.surfaceInterval = 5400;
            UddfTesting.simpleDive(second);
            sut.import(exporter.exportAll());

            expect(schedules.length).toBe(4);
            expect(toDto(schedules.dives[2])).toEqual(toDto(schedules.dives[0]));
            expect(toDto(schedules.dives[3])).toEqual(toDto(schedules.dives[1]));
        });

        it('zeroes working pressure in metric units', () => {
            UddfTesting.simpleDive(schedules.selected);
            const xml = exporter.exportSelected().replace('"workPressure":0', '"workPressure":232');
            const report = sut.import(xml);

            expect(report.imported).toBe(1);
            expect(toDto(schedules.dives[1]).tanks[0].workPressure).toBe(0);
        });
    });

    describe('Imported dives', () => {
        it('are added after existing dives and the first one is selected', () => {
            sut.import(mixedPlanAndLog);

            expect(schedules.length).toBe(2);
            expect(schedules.selected.index).toBe(1);
        });

        it('are compared with previously selected dive', () => {
            const comparator = TestBed.inject(ProfileComparatorService);
            sut.import(onePlan);

            expect(comparator.profileAIndex).toBe(0);
            expect(comparator.profileBIndex).toBe(1);
        });

        it('are saved', () => {
            sut.import(onePlan);
            expect(localStorage.getItem('preferences')).toContain('"fO2":0.32');
        });
    });

    describe('Foreign plan', () => {
        let imported: DiveDto;

        beforeEach(() => {
            sut.import(subsurfaceLike32);
            imported = toDto(schedules.dives[1]);
        });

        it('drops the surfacing segment', () => {
            expect(imported.plan.map(s => s.endDepth)).toEqual([30, 30, 6, 6]);
        });

        it('assigns tank without mix to deco gas', () => {
            expect(imported.tanks.map(t => t.gas.fO2)).toEqual([0.21, 0.5]);
            expect(imported.plan[3].tankId).toBe(2);
        });

        it('converts tank units', () => {
            expect(imported.tanks[0].size).toBe(12);
            expect(imported.tanks[0].startPressure).toBe(200);
        });

        it('applies linked gradient factors and altitude', () => {
            expect(imported.options.gfLow).toBe(0.3);
            expect(imported.options.gfHigh).toBe(0.85);
            expect(imported.options.altitude).toBe(300);
        });

        it('reports warnings', () => {
            const keys = sut.report?.warnings.map(w => w.key);
            expect(keys).toContain('uddf.percentFraction');
            expect(keys).toContain('uddf.tankWithoutMix');
            expect(keys).toContain('uddf.tankPressureMissing');
        });

        it('switches to complex view', () => {
            expect(TestBed.inject(ViewSwitchService).isComplex).toBe(true);
        });
    });

    describe('Untrusted content', () => {
        const withApplicationData = (json: string): string => onePlan.replace(
            '<tankdata', `<applicationdata><dugong version="1"><![CDATA[${json}]]></dugong></applicationdata><tankdata`);

        it('skips only the broken dive', () => {
            const broken = withApplicationData('{"options":null,"diver":{},"tanks":[null],"plan":[]}');
            const xml = broken.replace('</repetitiongroup>', mixedPlanAndLog.substring(
                mixedPlanAndLog.indexOf('<dive id="p1">'), mixedPlanAndLog.indexOf('<dive id="s1">')) + '</repetitiongroup>');
            const report = sut.import(xml);

            expect(report.imported).toBe(2);
            expect(report.warnings).toContainEqual({ diveIndex: 1, key: 'uddf.corruptApplicationData' });
        });

        it('falls back to standard elements for fractional tank id', () => {
            UddfTesting.simpleDive(schedules.selected);
            const xml = exporter.exportSelected().replace('"tankId":1', '"tankId":1.5');
            const report = sut.import(xml);

            expect(report.warnings).toContainEqual({ diveIndex: 1, key: 'uddf.corruptApplicationData' });
            expect(toDto(schedules.dives[1]).plan.every(s => s.tankId === 1)).toBe(true);
        });

        it('falls back to standard elements for text values', () => {
            UddfTesting.simpleDive(schedules.selected);
            const xml = exporter.exportSelected().replace(/"salinity":\d+/, '"salinity":"toString"');
            const report = sut.import(xml);

            expect(report.warnings).toContainEqual({ diveIndex: 1, key: 'uddf.corruptApplicationData' });
        });

        const gradientFactors = '<gradientfactorlow>0.3</gradientfactorlow><gradientfactorhigh>0.85</gradientfactorhigh>';

        it('normalizes gradient factors in percent', () => {
            const percent = '<gradientfactorlow>30</gradientfactorlow><gradientfactorhigh>85</gradientfactorhigh>';
            const xml = subsurfaceLike32.replace(gradientFactors, percent);
            sut.import(xml);

            expect(toDto(schedules.dives[1]).options.gfLow).toBe(0.3);
            expect(toDto(schedules.dives[1]).options.gfHigh).toBe(0.85);
        });

        it('ignores missing gradient factors', () => {
            const xml = subsurfaceLike32.replace(gradientFactors, '');
            const report = sut.import(xml);

            expect(report.imported).toBe(1);
            expect(report.warnings).toContainEqual({ diveIndex: 1, key: 'uddf.gradientFactorsIgnored' });
        });
    });

    describe('Report', () => {
        it('skips dive log as not supported', () => {
            const report = sut.import(shearwaterLike);

            expect(report.imported).toBe(0);
            expect(report.skipped).toEqual([{ diveIndex: 1, key: 'uddf.logNotSupported' }]);
            expect(schedules.length).toBe(1);
        });

        it('imports plans from mixed file', () => {
            const report = sut.import(mixedPlanAndLog);

            expect(report.imported).toBe(1);
            expect(report.skipped).toEqual([{ diveIndex: 2, key: 'uddf.logNotSupported' }]);
        });

        it('falls back to standard elements for corrupted application data', () => {
            const report = sut.import(plannedProfile);

            expect(report.imported).toBe(1);
            expect(report.warnings).toContainEqual({ diveIndex: 1, key: 'uddf.corruptApplicationData' });
        });

        it('reports file which is not UDDF', () => {
            const report = sut.import(notXml);

            expect(report.error).toBe('uddf.notUddf');
            expect(sut.report).toBe(report);
            expect(schedules.length).toBe(1);
        });

        it('reports too large file', async () => {
            const file = new File(['x'], 'big.uddf');
            Object.defineProperty(file, 'size', { value: FileTransferService.maxFileSize + 1 });
            const report = await sut.importFile(file);

            expect(report.error).toBe('uddf.fileTooLarge');
        });

        it('imports file content', async () => {
            const report = await sut.importFile(new File([onePlan], 'plan.uddf'));
            expect(report.imported).toBe(1);
        });

        it('hides the report', () => {
            sut.import(onePlan);
            sut.hideReport();
            expect(sut.report).toBeUndefined();
        });
    });
});
