import { TestBed } from '@angular/core/testing';
import { ApplicationSettingsService } from './ApplicationSettings';
import { UnitConversion } from './UnitConversion';
import { CertificationsService } from './certifications.service';

describe('CertificationsService', () => {
    let sut: CertificationsService;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [CertificationsService, ApplicationSettingsService, UnitConversion] });
        sut = TestBed.inject(CertificationsService);
    });

    it('capabilities of selection', () => {
        expect(sut.capabilitiesFor(['ssi.ow']).maxDepth).toBe(18);
    });

    it('toggle on keeps catalog order', () => {
        expect(sut.toggled(['tdi.deco'], 'padi.ow', true)).toEqual(['padi.ow', 'tdi.deco']);
    });

    it('toggle on twice does not duplicate', () => {
        expect(sut.toggled(['padi.ow'], 'padi.ow', true)).toEqual(['padi.ow']);
    });

    it('toggle off removes', () => {
        expect(sut.toggled(['padi.ow', 'tdi.deco'], 'padi.ow', false)).toEqual(['tdi.deco']);
    });

    describe('Helium visibility', () => {
        let appSettings: ApplicationSettingsService;
        const noHe = [{ he: 0 }];

        beforeEach(() => {
            appSettings = TestBed.inject(ApplicationSettingsService);
        });

        it('visible without certifications', () => {
            expect(sut.showHelium(noHe)).toBe(true);
        });

        it('hidden when no selected cert allows helium', () => {
            appSettings.certifications = ['ssi.aow', 'ssi.ean'];
            expect(sut.showHelium(noHe)).toBe(false);
        });

        it('visible when hide switch is off', () => {
            appSettings.certifications = ['ssi.aow'];
            appSettings.hideBeyondCertifications = false;
            expect(sut.showHelium(noHe)).toBe(true);
        });

        it('visible when a tank already contains helium', () => {
            appSettings.certifications = ['ssi.aow'];
            expect(sut.showHelium([{ he: 0 }, { he: 35 }])).toBe(true);
        });

        it('visible when any cert allows helium', () => {
            appSettings.certifications = ['ssi.aow', 'tdi.trimix'];
            expect(sut.showHelium(noHe)).toBe(true);
        });

        it('hiding is active only with selected certifications and hide switch on', () => {
            expect(sut.hidingActive).toBe(false);
            appSettings.certifications = ['ssi.aow'];
            expect(sut.hidingActive).toBe(true);
            appSettings.hideBeyondCertifications = false;
            expect(sut.hidingActive).toBe(false);
        });
    });
});
