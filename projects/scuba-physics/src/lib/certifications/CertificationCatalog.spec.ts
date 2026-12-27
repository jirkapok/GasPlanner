import { CertificationCatalog } from './CertificationCatalog';
import { CertificationLimits, GasLimit } from './Certification';
import { minutes } from './CertificationFixtures.testing';

describe('CertificationCatalog', () => {
    const all = CertificationCatalog.all;
    const limitsOf = (name: string): CertificationLimits | undefined => all.find(c => c.name === name)?.limits;

    it('contains all diving certifications', () => {
        expect(all.length).toBe(31);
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

    it('keeps the catalog order', () => {
        expect(all[0].name).toBe('PADI Open Water');
        expect(all[all.length - 1].name).toBe('GUE Tech 2');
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
        ['GUE Tech 2', { maxDepth: 75, maxDecoTime: minutes(90), gasLimit: GasLimit.hypoxicTrimix, ccrAllowed: false }]
    ])('%s limits', (name: string, expected: CertificationLimits) => {
        expect(limitsOf(name)).toEqual(expected);
    });
});
