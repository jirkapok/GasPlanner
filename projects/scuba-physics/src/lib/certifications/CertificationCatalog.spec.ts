import { CertificationCatalog } from './CertificationCatalog';
import { CertificationLimits, GasLimit } from './Certification';
import { minutes } from './CertificationFixtures.testing';

describe('CertificationCatalog', () => {
    const all = CertificationCatalog.all;
    const limitsOf = (name: string): CertificationLimits | undefined => all.find(c => c.name === name)?.limits;

    it('contains all diving certifications', () => {
        expect(all.length).toBe(75);
    });

    it('names are unique and not empty', () => {
        const names = all.map(c => c.name);
        expect(new Set(names).size).toBe(names.length);
        names.forEach(n => expect(n.length).toBeGreaterThan(0));
    });

    it('all entries are open circuit courses', () => {
        all.forEach(c => expect(c.limits.ccrAllowed).toBe(false));
    });

    it('certification has only name and limits', () => {
        all.forEach(c => expect(Object.keys(c).sort()).toEqual(['limits', 'name']));
    });

    it('contains all agencies in order', () => {
        const agencies = all.map(c => c.name.split(' ')[0]).filter((a, i, list) => list.indexOf(a) === i);
        expect(agencies).toEqual(['PADI', 'SSI', 'SDI', 'TDI', 'GUE', 'NAUI', 'BSAC', 'CMAS', 'IANTD', 'RAID', 'UTD']);
    });

    it('keeps the catalog order', () => {
        expect(all[0].name).toBe('PADI Open Water');
        expect(all[all.length - 1].name).toBe('UTD Tech 3 Diver');
    });

    it('gas only certifications are dropped', () => {
        const names = all.map(c => c.name);
        names.forEach(n => {
            expect(n).not.toContain('Enriched Air');
            expect(n).not.toContain('Nitrox 40');
        });
        expect(names).not.toContain('TDI Nitrox');
    });

    it.each([
        ['PADI Open Water', { maxDepth: 18, maxDecoTime: 0, ccrAllowed: false }],
        ['PADI Tec 40', { maxDepth: 40, maxDecoTime: minutes(15), gasLimit: GasLimit.normoxicTrimix, ccrAllowed: false }],
        ['SSI Decompression Diving', { maxDepth: 40, maxDecoTime: minutes(15), gasLimit: GasLimit.nitroxMax40, ccrAllowed: false }],
        ['TDI Advanced Trimix', { maxDepth: 100, gasLimit: GasLimit.hypoxicTrimix, ccrAllowed: false }],
        ['GUE Tech 2', { maxDepth: 75, maxDecoTime: minutes(90), gasLimit: GasLimit.hypoxicTrimix, ccrAllowed: false }],
        ['NAUI Open Water Scuba Diver', { maxDepth: 18, maxDecoTime: 0, ccrAllowed: false }],
        ['NAUI Helitrox Diver', { maxDepth: 52, gasLimit: GasLimit.normoxicTrimix, ccrAllowed: false }],
        ['BSAC Advanced Ocean Diver', { maxDepth: 30, maxDecoTime: 0, gasLimit: GasLimit.nitroxMax40, ccrAllowed: false }],
        ['BSAC Sport Mixed Gas Diver', { maxDepth: 50, maxDecoTime: minutes(45), gasLimit: GasLimit.normoxicTrimix, ccrAllowed: false }],
        ['CMAS Advanced Trimix Diver', { maxDepth: 100, gasLimit: GasLimit.hypoxicTrimix, ccrAllowed: false }],
        ['IANTD Technical Diver', { maxDepth: 55, gasLimit: GasLimit.nitroxMax100, ccrAllowed: false }],
        ['RAID Normoxic Trimix Decompression', { maxDepth: 60, gasLimit: GasLimit.normoxicTrimix, ccrAllowed: false }],
        ['UTD Recreational Diver 1', { maxDepth: 18, maxDecoTime: 0, gasLimit: GasLimit.nitroxMax40, ccrAllowed: false }],
        ['UTD Techreational Diver', { maxDepth: 39, maxDecoTime: minutes(30), gasLimit: GasLimit.normoxicTrimix, ccrAllowed: false }],
        ['UTD Tech 1 Diver', { maxDepth: 48, maxDecoTime: minutes(30), gasLimit: GasLimit.normoxicTrimix, ccrAllowed: false }],
        ['UTD Tech 2 Diver', { maxDepth: 60, maxDecoTime: minutes(60), gasLimit: GasLimit.normoxicTrimix, ccrAllowed: false }],
        ['UTD Tech 3 Diver', { maxDepth: 75, gasLimit: GasLimit.hypoxicTrimix, ccrAllowed: false }],
        ['GUE Fundamentals', { maxDepth: 30, gasLimit: GasLimit.nitroxMax40, ccrAllowed: false }],
        ['GUE Tech 1', { maxDepth: 51, maxDecoTime: minutes(30), gasLimit: GasLimit.normoxicTrimix, ccrAllowed: false }],
        ['UTD Essentials of Rec/Tec', { maxDepth: 30, gasLimit: GasLimit.nitroxMax40, ccrAllowed: false }]
    ])('%s limits', (name: string, expected: CertificationLimits) => {
        expect(limitsOf(name)).toEqual(expected);
    });
});
