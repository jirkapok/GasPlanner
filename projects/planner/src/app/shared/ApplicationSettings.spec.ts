import { TestBed } from '@angular/core/testing';
import { ApplicationSettingsService } from './ApplicationSettings';
import { UnitConversion } from './UnitConversion';
import { AppOptionsDto } from './serialization.model';
import { GasLimit } from 'scuba-physics';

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

        it('defaults to no certification limits and hiding enabled', () => {
            expect(sut.certificationLimits).toEqual({});
            expect(sut.hideBeyondCertifications).toBe(true);
        });

        it('loads stored certification limits', () => {
            sut.loadFrom({ ...baseDto(), certificationLimits: { maxDepth: 30, gasLimit: GasLimit.nitroxMax40 } });
            expect(sut.certificationLimits).toEqual({ maxDepth: 30, gasLimit: GasLimit.nitroxMax40 });
        });

        it('loads old preferences without certification fields', () => {
            sut.certificationLimits = { maxDepth: 18 };
            sut.hideBeyondCertifications = false;
            sut.loadFrom(baseDto());
            expect(sut.certificationLimits).toEqual({});
            expect(sut.hideBeyondCertifications).toBe(true);
        });

        it('ignores the old certification ids', () => {
            const old = { ...baseDto(), certifications: ['padi.ow'] } as AppOptionsDto;
            sut.loadFrom(old);
            expect(sut.certificationLimits).toEqual({});
        });
    });
});
