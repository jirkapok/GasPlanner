import { TestBed } from '@angular/core/testing';
import { CertificationCatalog, CircuitType, GasLimit, GasNames, StandardGases } from 'scuba-physics';
import { ApplicationSettingsService } from './ApplicationSettings';
import { UnitConversion } from './UnitConversion';
import { CertificationsService } from './certifications.service';

describe('CertificationsService', () => {
    let sut: CertificationsService;
    let appSettings: ApplicationSettingsService;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [CertificationsService, ApplicationSettingsService, UnitConversion] });
        sut = TestBed.inject(CertificationsService);
        appSettings = TestBed.inject(ApplicationSettingsService);
    });

    it('offers the catalog certifications', () => {
        expect(sut.certifications).toBe(CertificationCatalog.all);
    });

    describe('Search', () => {
        const names = (text: string): string[] => sut.search(text).map(c => c.name);

        it('empty text finds all certifications', () => {
            expect(sut.search('  ')).toEqual(CertificationCatalog.all);
        });

        it('is case insensitive', () => {
            expect(names('tec 40')).toEqual(['PADI Tec 40']);
        });

        it('finds text anywhere in the name', () => {
            expect(names('open water')).toContain('PADI Open Water');
            expect(names('open water')).toContain('PADI Advanced Open Water');
        });

        it('all words have to match in any order', () => {
            expect(names('40 padi')).toEqual(['PADI Tec 40']);
        });

        it('finds nothing for unknown text', () => {
            expect(sut.search('xyz')).toEqual([]);
        });
    });

    it('offers gas limits in enum order', () => {
        expect(sut.gasLimits).toEqual([
            GasLimit.airOnly, GasLimit.nitroxMax40, GasLimit.nitroxMax100, GasLimit.normoxicTrimix, GasLimit.hypoxicTrimix
        ]);
    });

    describe('Helium visibility', () => {
        const noHe = [{ he: 0 }];

        it('visible without gas limit', () => {
            expect(sut.showHelium(noHe)).toBe(true);
        });

        it('hidden for nitrox gas limit', () => {
            appSettings.certificationLimits = { gasLimit: GasLimit.nitroxMax100 };
            expect(sut.showHelium(noHe)).toBe(false);
        });

        it('visible for trimix gas limit', () => {
            appSettings.certificationLimits = { gasLimit: GasLimit.normoxicTrimix };
            expect(sut.showHelium(noHe)).toBe(true);
        });

        it('visible when a tank already contains helium', () => {
            appSettings.certificationLimits = { gasLimit: GasLimit.nitroxMax40 };
            expect(sut.showHelium([{ he: 0 }, { he: 20 }])).toBe(true);
        });

        it('visible when hide switch is off', () => {
            appSettings.certificationLimits = { gasLimit: GasLimit.nitroxMax100 };
            appSettings.hideBeyondCertifications = false;
            expect(sut.showHelium(noHe)).toBe(true);
        });
    });

    describe('Standard gases', () => {
        it('all names without gas limit', () => {
            expect(sut.standardGases(true)).toEqual(StandardGases.allNames());
            expect(sut.standardGases(false)).toEqual(StandardGases.nitroxNames());
        });

        it('nitrox up to 40 % keeps nitrox gases up to EAN40', () => {
            appSettings.certificationLimits = { gasLimit: GasLimit.nitroxMax40 };
            const names = sut.standardGases(true);
            expect(names).toContain(GasNames.airName);
            expect(names).toContain('EAN32');
            expect(names).toContain('EAN36');
            expect(names).not.toContain(GasNames.oxygenName);
            expect(names.some(n => n.startsWith('Trimix') || n.startsWith('Helitrox'))).toBe(false);
        });

        it('air only keeps only air', () => {
            appSettings.certificationLimits = { gasLimit: GasLimit.airOnly };
            expect(sut.standardGases(false)).toEqual([GasNames.airName]);
        });

        it('hide switch off keeps all names', () => {
            appSettings.certificationLimits = { gasLimit: GasLimit.airOnly };
            appSettings.hideBeyondCertifications = false;
            expect(sut.standardGases(true)).toEqual(StandardGases.allNames());
        });

        it('returns the same list until limits change', () => {
            const first = sut.standardGases(false);
            expect(sut.standardGases(false)).toBe(first);
            appSettings.certificationLimits = { gasLimit: GasLimit.airOnly };
            expect(sut.standardGases(false)).not.toBe(first);
        });
    });

    describe('Circuit types', () => {
        const all = [CircuitType.oc, CircuitType.pscr, CircuitType.mccr, CircuitType.eccr];

        it('all circuits without CCR limit', () => {
            expect(sut.circuitTypes(CircuitType.oc)).toEqual(all);
        });

        it('hidden for open circuit dive, when rebreather is not allowed', () => {
            appSettings.certificationLimits = { ccrAllowed: false };
            expect(sut.circuitTypes(CircuitType.oc)).toEqual([]);
        });

        it('only open circuit and current rebreather, when rebreather already used', () => {
            appSettings.certificationLimits = { ccrAllowed: false };
            expect(sut.circuitTypes(CircuitType.mccr)).toEqual([CircuitType.oc, CircuitType.mccr]);
        });

        it('all circuits when hide switch is off', () => {
            appSettings.certificationLimits = { ccrAllowed: false };
            appSettings.hideBeyondCertifications = false;
            expect(sut.circuitTypes(CircuitType.oc)).toEqual(all);
        });
    });

    describe('Limits form', () => {
        const limits = { maxDepth: 30, maxDecoTime: 900, gasLimit: GasLimit.nitroxMax40, ccrAllowed: false };
        const form = { maxDepth: 30, maxDecoTime: 15, gasLimit: GasLimit.nitroxMax40, ccrAllowed: false };

        it('empty limits are empty fields and allowed rebreather', () => {
            expect(sut.toForm({})).toEqual({ maxDepth: null, maxDecoTime: null, gasLimit: null, ccrAllowed: true });
        });

        it('converts limits to metric form values', () => {
            expect(sut.toForm(limits)).toEqual(form);
        });

        it('converts max depth to feet', () => {
            TestBed.inject(UnitConversion).imperialUnits = true;
            expect(sut.toForm(limits).maxDepth).toBe(98);
        });

        it('converts metric form values back to limits', () => {
            expect(sut.fromForm(form)).toEqual(limits);
        });

        it('empty fields are not checked', () => {
            expect(sut.fromForm({ maxDepth: null, maxDecoTime: null, gasLimit: null, ccrAllowed: true }))
                .toEqual({ ccrAllowed: true });
        });

        it('converts max depth in feet to meters', () => {
            TestBed.inject(UnitConversion).imperialUnits = true;
            expect(sut.fromForm({ ...form, maxDepth: 98 }).maxDepth).toBeCloseTo(29.87, 2);
        });
    });
});
