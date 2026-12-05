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
});
