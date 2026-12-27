import { TestBed } from '@angular/core/testing';
import { DiveFacts, ViolationKind } from 'scuba-physics';
import { ApplicationSettingsService } from './ApplicationSettings';
import { UnitConversion } from './UnitConversion';
import { CertificationLimitsService } from './certificationLimits.service';

describe('CertificationLimitsService', () => {
    let appSettings: ApplicationSettingsService;
    let sut: CertificationLimitsService;
    const facts: DiveFacts = {
        maxDepth: 30, isDeco: false, decoTime: 0, gases: [{ fO2: 0.209, fHe: 0 }], isRebreather: false
    };

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [ApplicationSettingsService, UnitConversion] });
        appSettings = TestBed.inject(ApplicationSettingsService);
        sut = new CertificationLimitsService(appSettings);
    });

    it('default settings: no violations', () => {
        expect(sut.check(facts)).toEqual([]);
    });

    it('checks against stored certification limits', () => {
        appSettings.certificationLimits = { maxDepth: 18 };
        expect(sut.check(facts)).toEqual([{ kind: ViolationKind.maxDepth, limit: 18, actual: 30 }]);
    });
});
