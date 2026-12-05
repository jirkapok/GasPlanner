import { TestBed } from '@angular/core/testing';
import { GasNames, StandardGases } from 'scuba-physics';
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

    describe('Standard gases', () => {
        let appSettings: ApplicationSettingsService;

        beforeEach(() => {
            appSettings = TestBed.inject(ApplicationSettingsService);
        });

        it('all names without certifications', () => {
            expect(sut.standardGases(true)).toEqual(StandardGases.allNames());
            expect(sut.standardGases(false)).toEqual(StandardGases.nitroxNames());
        });

        it('air only certification keeps only air', () => {
            appSettings.certifications = ['ssi.ow'];
            expect(sut.standardGases(false)).toEqual([GasNames.airName]);
        });

        it('gas-only certification keeps the default air', () => {
            appSettings.certifications = ['tdi.ean'];
            const names = sut.standardGases(false);
            expect(names).toContain(GasNames.airName);
            expect(names).toContain('EAN32');
        });

        it('max O2 40 % drops EAN50 and oxygen', () => {
            appSettings.certifications = ['ssi.aow', 'ssi.ean40'];
            const names = sut.standardGases(false);
            expect(names).toContain('EAN32');
            expect(names).not.toContain('EAN50');
            expect(names).not.toContain(GasNames.oxygenName);
        });

        it('normoxic trimix cert drops hypoxic mixes', () => {
            appSettings.certifications = ['tdi.trimix'];
            const names = sut.standardGases(true);
            expect(names).toContain('Trimix 18/45');
            expect(names).not.toContain('Trimix 15/55');
        });

        it('hide switch off keeps all names', () => {
            appSettings.certifications = ['ssi.ow'];
            appSettings.hideBeyondCertifications = false;
            expect(sut.standardGases(true)).toEqual(StandardGases.allNames());
        });

        it('returns the same list until certifications change', () => {
            const first = sut.standardGases(false);
            expect(sut.standardGases(false)).toBe(first);
            appSettings.certifications = ['ssi.ow'];
            expect(sut.standardGases(false)).not.toBe(first);
        });
    });
});
