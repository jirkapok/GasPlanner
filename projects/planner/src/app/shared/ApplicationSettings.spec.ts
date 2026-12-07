import { TestBed } from '@angular/core/testing';
import { ApplicationSettingsService } from './ApplicationSettings';
import { UnitConversion } from './UnitConversion';
import { AppOptionsDto } from './serialization.model';

describe('ApplicationSettingsService', () => {
    let sut: ApplicationSettingsService;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            declarations: [],
            imports: [],
            providers: [
                ApplicationSettingsService, UnitConversion
            ]
        }).compileComponents();

        sut = TestBed.inject(ApplicationSettingsService);
    });

    it('Applies gas density', () => {
        sut.maxGasDensity = 5.3;
        expect(sut.maxGasDensity).toBeCloseTo(5.3, 3);
    });

    describe('Imperial units', () => {
        beforeEach(() => {
            const units = TestBed.inject(UnitConversion);
            units.imperialUnits = true;
        });

        it('Applies gas density in lbs/cuft', () => {
            expect(sut.maxGasDensity).toBeCloseTo(0.35583937, 8);
        });
    });

    describe('Certifications', () => {
        const baseDto = (): AppOptionsDto => ({
            imperialUnits: false, isComplex: false, consumptionInLiters: false, language: 'en',
            maxDensity: 5.7, primaryTankReserve: 30, stageTankReserve: 20,
            icdIgnored: false, densityIgnored: false, noDecoIgnored: false, missingAirBreakIgnored: false
        });

        it('defaults to no certifications and hiding enabled', () => {
            expect(sut.certifications).toEqual([]);
            expect(sut.hideBeyondCertifications).toBe(true);
        });

        it('loads old preferences without certification fields', () => {
            sut.certifications = ['padi.ow'];
            sut.hideBeyondCertifications = false;
            sut.loadFrom(baseDto());
            expect(sut.certifications).toEqual([]);
            expect(sut.hideBeyondCertifications).toBe(true);
        });

        it('drops unknown certification ids on load', () => {
            sut.loadFrom({ ...baseDto(), certifications: ['padi.ow', 'removed.cert'], hideBeyondCertifications: false });
            expect(sut.certifications).toEqual(['padi.ow']);
            expect(sut.hideBeyondCertifications).toBe(false);
        });
    });
});
