import { Agency, Certification, CertificationLimits } from './Certification';
import { CertificationCatalog } from './CertificationCatalog';
import { Time } from '../physics/Time';

type Row = [id: string, maxDepth?: number, decoAllowed?: boolean, maxDecoTimeMin?: number,
    backGasOnlyMin?: number, minO2?: number, maxO2?: number, heliumAllowed?: boolean, maxHe?: number];

// Spec §3.1 — update this table and the spec together.
const expected: Row[] = [
    ['padi.ow', 18, false],
    ['padi.aow', 30, false],
    ['padi.deep', 40, false, undefined, undefined, undefined, 0.21, false],
    ['padi.ean', undefined, undefined, undefined, undefined, undefined, 0.40, false],
    ['padi.tec40', 40, true, 15, 10, 0.21, 0.50, undefined, 0.35],
    ['padi.tec45', 45, true],
    ['padi.tec50', 50, true, undefined, undefined, undefined, 1, undefined, 0.40],
    ['padi.trimix65', 65, true, undefined, undefined, 0.18, 1, true],
    ['padi.trimix', 90, true, undefined, undefined, undefined, undefined, true],
    ['ssi.ow', 18, false, undefined, undefined, undefined, 0.21, false],
    ['ssi.aow', 30, false, undefined, undefined, undefined, 0.21, false],
    ['ssi.deep', 40, false, undefined, undefined, undefined, undefined, false],
    ['ssi.ean', undefined, undefined, undefined, undefined, undefined, 0.32, false],
    ['ssi.ean40', undefined, undefined, undefined, undefined, undefined, 0.40, false],
    ['ssi.deco', 40, true, 15, undefined, undefined, 0.40, false],
    ['ssi.ern', 40, true, 15, undefined, undefined, 1, false],
    ['ssi.er', 45, true, 25, undefined, undefined, 1, false],
    ['ssi.ertx', 45, true, 25, undefined, 0.21, 1, true],
    ['ssi.ter', 50, true, undefined, undefined, undefined, 1, false],
    ['ssi.tertx', 60, true, undefined, undefined, 0.18, 1, true],
    ['ssi.hypoxic', 100, true, undefined, undefined, undefined, 1, true],
    ['sdi.ow', 18, false, undefined, undefined, undefined, 0.21, false],
    ['sdi.adv', 30, false],
    ['sdi.deep', 40, false],
    ['tdi.ean', undefined, undefined, undefined, undefined, 0.22, 0.40, false],
    ['tdi.advean', 40, false, undefined, undefined, 0.21, 1, false],
    ['tdi.deco', 45, true, undefined, undefined, undefined, undefined, false],
    ['tdi.er', 55, true, undefined, undefined, undefined, 1, false],
    ['tdi.trimix', 60, true, undefined, undefined, 0.18, 1, true],
    ['tdi.advtrimix', 100, true, undefined, undefined, undefined, 1, true],
    ['gue.rec1', 21, false, undefined, undefined, undefined, undefined, false],
    ['gue.rec2', 30, false, undefined, undefined, undefined, 0.32, undefined, 0.30],
    ['gue.rec3', 40, true, 15, undefined, 0.21, undefined, undefined, 0.35],
    ['gue.tech1', 51, true, 30, undefined, undefined, 1, true],
    ['gue.tech2', 75, true, 90, undefined, undefined, undefined, true],
];

const toLimits = (r: Row): CertificationLimits => {
    const all: CertificationLimits = {
        maxDepth: r[1], decoAllowed: r[2],
        maxDecoTime: r[3] === undefined ? undefined : Time.oneMinute * r[3],
        maxDecoTimeBackGasOnly: r[4] === undefined ? undefined : Time.oneMinute * r[4],
        minO2: r[5], maxO2: r[6], heliumAllowed: r[7], maxHe: r[8]
    };
    // drop undefined keys, so toEqual compares only defined limits
    return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined));
};

describe('CertificationCatalog', () => {
    const all = CertificationCatalog.all;

    it('contains exactly the spec §3.1 certifications in order', () => {
        expect(all.map(c => c.id)).toEqual(expected.map(r => r[0]));
    });

    expected.forEach(row => {
        it(`${row[0]} has the spec §3.1 limits`, () => {
            const cert = CertificationCatalog.byId(row[0]) as Certification;
            expect(cert.limits).toEqual(toLimits(row));
        });
    });

    it('ids are unique', () => {
        expect(new Set(all.map(c => c.id)).size).toBe(all.length);
    });

    it('every cert has a name and edition', () => {
        all.forEach(c => {
            expect(c.name.length).withContext(c.id).toBeGreaterThan(0);
            expect(c.edition.length).withContext(c.id).toBeGreaterThan(0);
        });
    });

    it('every defined limit has a source url and no source exists without a limit (D3)', () => {
        all.forEach(c => {
            const limitKeys = Object.keys(c.limits).sort();
            const sourceKeys = Object.keys(c.sources).sort();
            expect(sourceKeys).withContext(c.id).toEqual(limitKeys);
            Object.values(c.sources).forEach(url => expect(url).withContext(c.id).toMatch(/^https:\/\//));
        });
    });

    it('exactly the nitrox certs are gas-only and define gas limits only (D5)', () => {
        const gasOnly = all.filter(c => c.gasOnly).map(c => c.id);
        expect(gasOnly).toEqual(['padi.ean', 'ssi.ean', 'ssi.ean40', 'tdi.ean']);
        const gasKeys = ['maxO2', 'minO2', 'heliumAllowed', 'maxHe'];
        all.filter(c => c.gasOnly).forEach(c =>
            Object.keys(c.limits).forEach(k => expect(gasKeys).withContext(c.id).toContain(k)));
    });

    it('spot checks D3/D4', () => {
        expect(CertificationCatalog.byId('padi.aow')?.limits.maxDepth).toBe(30);
        expect(CertificationCatalog.byId('padi.tec45')?.limits.maxO2).toBeUndefined();
        expect(CertificationCatalog.byId('padi.ow')?.limits.maxO2).toBeUndefined();
        expect(CertificationCatalog.byId('tdi.deco')?.limits.maxO2).toBeUndefined();
        expect(CertificationCatalog.byId('padi.trimix65')?.limits.maxDecoTime).toBeUndefined();
    });

    it('byAgency returns the agency certs ordered by level', () => {
        const padi = CertificationCatalog.byAgency(Agency.padi);
        expect(padi.map(c => c.id)).toEqual(
            ['padi.ow', 'padi.aow', 'padi.deep', 'padi.ean', 'padi.tec40', 'padi.tec45', 'padi.tec50',
                'padi.trimix65', 'padi.trimix']);
        const levels = padi.map(c => c.level);
        expect(levels).toEqual([...levels].sort((a, b) => a - b));
    });

    it('SDI and TDI share one agency group', () => {
        const ids = CertificationCatalog.byAgency(Agency.tdiSdi).map(c => c.id);
        expect(ids[0]).toBe('sdi.ow');
        expect(ids).toContain('tdi.advtrimix');
    });

    it('byIds keeps catalog order and drops unknown ids', () => {
        const found = CertificationCatalog.byIds(['tdi.deco', 'unknown.cert', 'padi.ow']);
        expect(found.map(c => c.id)).toEqual(['padi.ow', 'tdi.deco']);
    });

    it('byId returns undefined for unknown id', () => {
        expect(CertificationCatalog.byId('nope')).toBeUndefined();
    });

    it('agency display names', () => {
        expect(CertificationCatalog.agencies()).toEqual([Agency.padi, Agency.ssi, Agency.tdiSdi, Agency.gue]);
        expect(CertificationCatalog.agencyName(Agency.tdiSdi)).toBe('SDI/TDI');
    });
});
