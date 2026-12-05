import { TestBed } from '@angular/core/testing';
import { DiveFacts, ViolationKind } from 'scuba-physics';
import { ApplicationSettingsService } from './ApplicationSettings';
import { UnitConversion } from './UnitConversion';
import { CertificationLimitsService } from './certificationLimits.service';

describe('CertificationLimitsService', () => {
    let appSettings: ApplicationSettingsService;
    let sut: CertificationLimitsService;
    const facts: DiveFacts = {
        maxDepth: 35, isDeco: false, decoTime: 0, bottomGases: [{ fO2: 0.209, fHe: 0 }], decoGases: []
    };

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [ApplicationSettingsService, UnitConversion] });
        appSettings = TestBed.inject(ApplicationSettingsService);
        sut = new CertificationLimitsService(appSettings);
    });

    it('no certifications selected: no violations', () => {
        expect(sut.check(facts)).toEqual({ violations: [] });
    });

    it('checks against selected catalog certifications', () => {
        appSettings.certifications = ['padi.aow'];
        const result = sut.check(facts);
        expect(result.closest?.id).toBe('padi.aow');
        expect(result.violations).toEqual([{ kind: ViolationKind.maxDepth, limit: 30, actual: 35 }]);
    });

    it('covered dive returns coveredBy', () => {
        appSettings.certifications = ['padi.aow', 'padi.deep'];
        expect(sut.check(facts).coveredBy?.id).toBe('padi.deep');
    });
});
