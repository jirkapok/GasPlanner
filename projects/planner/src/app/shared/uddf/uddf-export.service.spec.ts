import { TestBed } from '@angular/core/testing';
import { UddfDocument } from 'scuba-physics';
import { DiveSchedules } from '../dive.schedules';
import { UddfExportService } from './uddf-export.service';
import { UddfXmlReader } from './uddf-xml.reader';
import { UddfTesting, uddfTestingProviders } from './uddf.testing';
import { FileTransferService } from './file-transfer.service';
import { DiveDto } from '../serialization.model';

describe('UddfExportService', () => {
    let sut: UddfExportService;
    let schedules: DiveSchedules;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [...uddfTestingProviders, UddfExportService]
        });

        localStorage.clear();
        sut = TestBed.inject(UddfExportService);
        schedules = TestBed.inject(DiveSchedules);
    });

    describe('Can export', () => {
        it('is disabled before the profile is calculated', () => {
            expect(sut.canExport).toBe(false);
        });

        it('is enabled for calculated dive', () => {
            UddfTesting.simpleDive(schedules.selected);
            expect(sut.canExport).toBe(true);
        });

        it('export all is disabled for one dive', () => {
            UddfTesting.simpleDive(schedules.selected);
            expect(sut.canExportAll).toBe(false);
        });

        it('export all is disabled when any dive is not calculated', () => {
            UddfTesting.simpleDive(schedules.selected);
            schedules.add();
            expect(sut.canExportAll).toBe(false);
        });

        it('export all is enabled when all dives are calculated', () => {
            UddfTesting.simpleDive(schedules.selected);
            UddfTesting.simpleDive(schedules.add());
            expect(sut.canExportAll).toBe(true);
        });
    });

    describe('Selected trimix dive', () => {
        let doc: UddfDocument;
        let dto: DiveDto;

        beforeEach(() => {
            UddfTesting.trimixDive(schedules.selected);
            doc = UddfXmlReader.read(sut.exportSelected());
            dto = JSON.parse(doc.dives[0].applicationData ?? '') as DiveDto;
        });

        it('contains one dive', () => {
            expect(doc.dives.length).toBe(1);
        });

        it('contains distinct mixes', () => {
            expect(doc.mixes.map(m => m.id)).toEqual(['mix-18-45', 'mix-50-0']);
        });

        it('mix contains fractions', () => {
            expect(doc.mixes[0]).toEqual({ id: 'mix-18-45', name: 'Trimix 18/45', o2: 0.18, he: 0.45 });
        });

        it('tank is in SI units', () => {
            expect(doc.dives[0].tanks[0]).toEqual({
                id: 'tank-1',
                mixRef: 'mix-18-45',
                volume: 0.015,
                pressureBegin: 20000000,
                consumption: 20 / 60000
            });
        });

        it('links gradient factors', () => {
            expect(doc.decoModels).toEqual([{ id: 'dugong-gf-40-85', gfLow: 0.4, gfHigh: 0.85 }]);
            expect(doc.dives[0].decoModelRef).toBe('dugong-gf-40-85');
        });

        it('first dive has infinite surface interval', () => {
            expect(doc.dives[0].surfaceInterval).toBeUndefined();
        });

        it('profile starts and ends at surface', () => {
            const profile = doc.dives[0].plannedProfile ?? [];
            expect(profile[0]).toEqual({ depth: 0, divetime: 0, switchMix: 'mix-18-45' });
            expect(profile[profile.length - 1].depth).toBe(0);
        });

        it('profile switches to deco gas', () => {
            const profile = doc.dives[0].plannedProfile ?? [];
            expect(profile.some(w => w.switchMix === 'mix-50-0')).toBe(true);
        });

        it('samples are the same as planned profile', () => {
            expect(doc.dives[0].samples).toEqual(doc.dives[0].plannedProfile);
        });

        it('application data contains the dive', () => {
            expect(dto.plan.length).toBe(3);
            expect(dto.tanks.length).toBe(2);
        });

        it('is open circuit', () => {
            expect(doc.dives[0].diveMode).toBe('opencircuit');
        });
    });

    describe('All dives', () => {
        let doc: UddfDocument;

        beforeEach(() => {
            UddfTesting.simpleDive(schedules.selected);
            const second = schedules.add();
            second.surfaceInterval = 3600;
            UddfTesting.simpleDive(second);
            doc = UddfXmlReader.read(sut.exportAll());
        });

        it('contains all dives in order', () => {
            expect(doc.dives.map(d => d.id)).toEqual(['dive-1', 'dive-2']);
        });

        it('repetitive dive has surface interval', () => {
            expect(doc.dives[1].surfaceInterval).toBe(3600);
        });

        it('shares the same mix', () => {
            expect(doc.mixes.map(m => m.id)).toEqual(['mix-21-0']);
        });
    });

    describe('File', () => {
        it('selected file name contains dive number', () => {
            expect(sut.selectedFileName()).toMatch(/^dugong-\d{4}-\d{2}-\d{2}-dive1\.uddf$/);
        });

        it('all dives file name', () => {
            expect(sut.allFileName()).toMatch(/^dugong-\d{4}-\d{2}-\d{2}-all\.uddf$/);
        });

        it('downloads selected dive', async () => {
            UddfTesting.simpleDive(schedules.selected);
            const download = vi.spyOn(TestBed.inject(FileTransferService), 'download').mockResolvedValue();
            await sut.downloadSelected();
            expect(download).toHaveBeenCalledWith(expect.stringContaining('<uddf'), sut.selectedFileName(), 'application/xml');
        });
    });
});
