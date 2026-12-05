import { Time } from '../physics/Time';
import { Agency, Certification, CertificationLimits, CertificationSources } from './Certification';

/* eslint-disable max-len -- source URLs kept verbatim */
const padi1 = 'https://blog.padi.com/how-deep-can-open-water-vs-advanced-divers-go/';
const padi2 = 'https://blog.padi.com/whats-the-difference-between-the-padi-deep-diver-and-advanced-open-water-diver-courses/';
const padi3 = 'https://en.wikipedia.org/wiki/Nitrox';
const padi5 = 'https://blog.padi.com/tec-40-who-what-where-when-why/';
const padi7 = 'https://indepthmag.com/exploring-padis-new-tecrec-update-the-way-more-of-the-world-will-learn-to-tec/';
const padi8 = 'https://www.padi.com/education/technical-diving';
const padi11 = 'https://www.diverightinscuba.com/tec-50.html';
const padi12 = 'https://store.padi.com/en-us/ns/courses/tec-trimix-65/p/tec-trimix-65/';
const padi13 = 'https://www.rebreatherpro-training.com/padi-tec-65-ptf219';
const padi15 = 'https://store.padi.com/en-us/ns/courses/tec-trimix/p/tec-trimix/';
const ssiOw = 'https://www.divessi.com/en/get-certified/scuba-diving/open-water-diver';
const ssiAow = 'https://www.divessi.com/en/advanced-training/scuba-diving/advanced-open-water-diver';
const ssiDd = 'https://www.divessi.com/en/advanced-training/scuba-diving/deep-diving';
const ssiEan40 = 'https://www.divessi.com/en/advanced-training/scuba-diving/enriched-air-nitrox-40';
const ssiS18 = 'https://kmstc.org/wp-content/uploads/2018/09/STANDARDS_English-Imperial_IM.pdf';
const ssiDeco = 'https://training.divessi.com/course/scuba-training-standards-and-procedures-20241/continuing-education-programs/dedicated-equipment-specialties/decompression-diving';
const ssiErn = 'https://training.divessi.com/course/xr-training-standards-and-procedures-20241/xr-programs/open-circuit-programs/extended-range-nitrox-diving';
const ssiEr = 'https://training.divessi.com/course/xr-training-standards-and-procedures-20241/xr-programs/open-circuit-programs/extended-range';
const ssiTer = 'https://training.divessi.com/course/xr-training-standards-and-procedures-20241/xr-programs/open-circuit-programs/technical-extended-range';
const ssiHt = 'https://training.divessi.com/course/xr-training-standards-and-procedures-20241/xr-programs/open-circuit-programs/hypoxic-trimix';
const ssiBg = 'https://training.divessi.com/course/xr-training-standards-and-procedures-20241/xr-general-training-standards/equipment-definitions/breathing-gas-xr-programs';
const sdiS2 = 'https://www.tdisdi.com/wp-content/uploads/files/sandp/currentYear/SDI/complete_sections/Part%202-SDI%20Diver%20Standards.pdf';
const sdiS3 = 'https://www.tdisdi.com/wp-content/uploads/files/sandp/currentYear/SDI/complete_sections/Part%203-SDI%20Specialty%20Standards.pdf';
const tdiT2 = 'https://www.tdisdi.com/wp-content/uploads/files/sandp/currentYear/TDI/complete_sections/Part%202-TDI%20Diver%20Standards.pdf';
const gueS10 = 'https://www.gue.com/files/Standards_and_Procedures/GUE-Standards-v10.2.pdf';
/* eslint-enable max-len */

const minutes = (count: number): number => Time.oneMinute * count;

/** Same source for every defined limit */
const allFrom = (url: string, limits: CertificationLimits): CertificationSources =>
    Object.fromEntries(Object.keys(limits).map(k => [k, url]));

const cert = (id: string, agency: Agency, name: string, level: number, edition: string,
    limits: CertificationLimits, sources: CertificationSources, gasOnly = false): Certification => {
    const result: Certification = { id, agency, name, level, edition, limits, sources };
    if (gasOnly) {
        result.gasOnly = true;
    }
    return result;
};

const padiRec = 'PADI 2026';
const padiTec = 'PADI TecRec 2023';
const ssi = 'SSI EMS 2024';
const sdi = 'SDI v0626';
const tdi = 'TDI v0126';
const gue = 'GUE v10.2';

const tec40: CertificationLimits = {
    maxDepth: 40, decoAllowed: true, maxDecoTime: minutes(15), maxDecoTimeBackGasOnly: minutes(10),
    minO2: 0.21, maxO2: 0.5, maxHe: 0.35
};
const tec50: CertificationLimits = { maxDepth: 50, decoAllowed: true, maxO2: 1, maxHe: 0.4 };
const trimix65: CertificationLimits = { maxDepth: 65, decoAllowed: true, minO2: 0.18, maxO2: 1, heliumAllowed: true };

const entries: Certification[] = [
    // PADI
    cert('padi.ow', Agency.padi, 'Open Water', 1, padiRec,
        { maxDepth: 18, decoAllowed: false }, { maxDepth: padi1, decoAllowed: padi1 }),
    cert('padi.aow', Agency.padi, 'Advanced Open Water', 2, padiRec,
        { maxDepth: 30, decoAllowed: false }, { maxDepth: padi1, decoAllowed: padi1 }),
    cert('padi.deep', Agency.padi, 'Deep', 3, padiRec,
        { maxDepth: 40, decoAllowed: false, maxO2: 0.21, heliumAllowed: false },
        { maxDepth: padi1, decoAllowed: padi1, maxO2: padi2, heliumAllowed: padi2 }),
    cert('padi.ean', Agency.padi, 'Enriched Air', 4, padiRec,
        { maxO2: 0.4, heliumAllowed: false }, { maxO2: padi3, heliumAllowed: padi3 }, true),
    cert('padi.tec40', Agency.padi, 'Tec 40', 5, padiTec, tec40, {
        maxDepth: padi5, decoAllowed: padi5, maxDecoTime: padi7, maxDecoTimeBackGasOnly: padi5,
        minO2: padi7, maxO2: padi5, maxHe: padi7
    }),
    cert('padi.tec45', Agency.padi, 'Tec 45', 6, padiTec,
        { maxDepth: 45, decoAllowed: true }, { maxDepth: padi8, decoAllowed: padi8 }),
    cert('padi.tec50', Agency.padi, 'Tec 50', 7, padiTec, tec50,
        { maxDepth: padi8, decoAllowed: padi8, maxO2: padi11, maxHe: padi7 }),
    cert('padi.trimix65', Agency.padi, 'Tec Trimix 65', 8, padiTec, trimix65,
        { maxDepth: padi12, decoAllowed: padi12, minO2: padi12, maxO2: padi13, heliumAllowed: padi12 }),
    cert('padi.trimix', Agency.padi, 'Tec Trimix', 9, padiTec,
        { maxDepth: 90, decoAllowed: true, heliumAllowed: true },
        { maxDepth: padi15, decoAllowed: padi15, heliumAllowed: padi15 }),
    // SSI
    ...ssiEntries(),
    // SDI / TDI
    ...tdiEntries(),
    // GUE
    ...gueEntries()
];

function ssiEntries(): Certification[] {
    const ow: CertificationLimits = { maxDepth: 18, decoAllowed: false, maxO2: 0.21, heliumAllowed: false };
    const aow: CertificationLimits = { maxDepth: 30, decoAllowed: false, maxO2: 0.21, heliumAllowed: false };
    const deep: CertificationLimits = { maxDepth: 40, decoAllowed: false, heliumAllowed: false };
    const ean: CertificationLimits = { maxO2: 0.32, heliumAllowed: false };
    const ean40: CertificationLimits = { maxO2: 0.4, heliumAllowed: false };
    const deco: CertificationLimits = { maxDepth: 40, decoAllowed: true, maxDecoTime: minutes(15), maxO2: 0.4, heliumAllowed: false };
    const ern: CertificationLimits = { maxDepth: 40, decoAllowed: true, maxDecoTime: minutes(15), maxO2: 1, heliumAllowed: false };
    const er: CertificationLimits = { maxDepth: 45, decoAllowed: true, maxDecoTime: minutes(25), maxO2: 1, heliumAllowed: false };
    const ertx: CertificationLimits = {
        maxDepth: 45, decoAllowed: true, maxDecoTime: minutes(25), minO2: 0.21, maxO2: 1, heliumAllowed: true
    };
    const ter: CertificationLimits = { maxDepth: 50, decoAllowed: true, maxO2: 1, heliumAllowed: false };
    const tertx: CertificationLimits = { maxDepth: 60, decoAllowed: true, minO2: 0.18, maxO2: 1, heliumAllowed: true };
    const hypoxic: CertificationLimits = { maxDepth: 100, decoAllowed: true, maxO2: 1, heliumAllowed: true };
    return [
        cert('ssi.ow', Agency.ssi, 'Open Water', 1, ssi, ow, allFrom(ssiOw, ow)),
        cert('ssi.aow', Agency.ssi, 'Advanced Open Water', 2, ssi, aow, allFrom(ssiAow, aow)),
        cert('ssi.deep', Agency.ssi, 'Deep Diving', 3, ssi, deep, allFrom(ssiDd, deep)),
        cert('ssi.ean', Agency.ssi, 'Enriched Air Nitrox', 4, ssi, ean, allFrom(ssiS18, ean), true),
        cert('ssi.ean40', Agency.ssi, 'Nitrox 40', 5, ssi, ean40, allFrom(ssiEan40, ean40), true),
        cert('ssi.deco', Agency.ssi, 'Decompression Diving', 6, ssi, deco, allFrom(ssiDeco, deco)),
        cert('ssi.ern', Agency.ssi, 'Extended Range Nitrox', 7, ssi, ern, allFrom(ssiErn, ern)),
        cert('ssi.er', Agency.ssi, 'Extended Range', 8, ssi, er, allFrom(ssiEr, er)),
        cert('ssi.ertx', Agency.ssi, 'Extended Range Trimix', 9, ssi, ertx,
            { ...allFrom(ssiEr, ertx), minO2: ssiBg }),
        cert('ssi.ter', Agency.ssi, 'Technical Extended Range', 10, ssi, ter, allFrom(ssiTer, ter)),
        cert('ssi.tertx', Agency.ssi, 'TER Trimix', 11, ssi, tertx, allFrom(ssiTer, tertx)),
        cert('ssi.hypoxic', Agency.ssi, 'Hypoxic Trimix', 12, ssi, hypoxic, allFrom(ssiHt, hypoxic))
    ];
}

function tdiEntries(): Certification[] {
    const sdiOw: CertificationLimits = { maxDepth: 18, decoAllowed: false, maxO2: 0.21, heliumAllowed: false };
    const sdiAdv: CertificationLimits = { maxDepth: 30, decoAllowed: false };
    const sdiDeep: CertificationLimits = { maxDepth: 40, decoAllowed: false };
    const ean: CertificationLimits = { minO2: 0.22, maxO2: 0.4, heliumAllowed: false };
    const advEan: CertificationLimits = { maxDepth: 40, decoAllowed: false, minO2: 0.21, maxO2: 1, heliumAllowed: false };
    const deco: CertificationLimits = { maxDepth: 45, decoAllowed: true, heliumAllowed: false };
    const er: CertificationLimits = { maxDepth: 55, decoAllowed: true, maxO2: 1, heliumAllowed: false };
    const trimix: CertificationLimits = { maxDepth: 60, decoAllowed: true, minO2: 0.18, maxO2: 1, heliumAllowed: true };
    const advTrimix: CertificationLimits = { maxDepth: 100, decoAllowed: true, maxO2: 1, heliumAllowed: true };
    return [
        cert('sdi.ow', Agency.tdiSdi, 'SDI Open Water', 1, sdi, sdiOw, allFrom(sdiS2, sdiOw)),
        cert('sdi.adv', Agency.tdiSdi, 'SDI Advanced Adventure', 2, sdi, sdiAdv, allFrom(sdiS3, sdiAdv)),
        cert('sdi.deep', Agency.tdiSdi, 'SDI Deep', 3, sdi, sdiDeep, allFrom(sdiS3, sdiDeep)),
        cert('tdi.ean', Agency.tdiSdi, 'TDI Nitrox', 4, tdi, ean, allFrom(tdiT2, ean), true),
        cert('tdi.advean', Agency.tdiSdi, 'TDI Advanced Nitrox', 5, tdi, advEan, allFrom(tdiT2, advEan)),
        cert('tdi.deco', Agency.tdiSdi, 'TDI Decompression Procedures', 6, tdi, deco, allFrom(tdiT2, deco)),
        cert('tdi.er', Agency.tdiSdi, 'TDI Extended Range', 7, tdi, er, allFrom(tdiT2, er)),
        cert('tdi.trimix', Agency.tdiSdi, 'TDI Trimix', 8, tdi, trimix, allFrom(tdiT2, trimix)),
        cert('tdi.advtrimix', Agency.tdiSdi, 'TDI Advanced Trimix', 9, tdi, advTrimix, allFrom(tdiT2, advTrimix))
    ];
}

function gueEntries(): Certification[] {
    const rec1: CertificationLimits = { maxDepth: 21, decoAllowed: false, heliumAllowed: false };
    const rec2: CertificationLimits = { maxDepth: 30, decoAllowed: false, maxO2: 0.32, maxHe: 0.3 };
    const rec3: CertificationLimits = { maxDepth: 40, decoAllowed: true, maxDecoTime: minutes(15), minO2: 0.21, maxHe: 0.35 };
    const tech1: CertificationLimits = { maxDepth: 51, decoAllowed: true, maxDecoTime: minutes(30), maxO2: 1, heliumAllowed: true };
    const tech2: CertificationLimits = { maxDepth: 75, decoAllowed: true, maxDecoTime: minutes(90), heliumAllowed: true };
    return [
        cert('gue.rec1', Agency.gue, 'Open Water (Rec 1)', 1, gue, rec1, allFrom(gueS10, rec1)),
        cert('gue.rec2', Agency.gue, 'Advanced Open Water (Rec 2)', 2, gue, rec2, allFrom(gueS10, rec2)),
        cert('gue.rec3', Agency.gue, 'Master Diver (Rec 3)', 3, gue, rec3, allFrom(gueS10, rec3)),
        cert('gue.tech1', Agency.gue, 'Tech 1', 4, gue, tech1, allFrom(gueS10, tech1)),
        cert('gue.tech2', Agency.gue, 'Tech 2', 5, gue, tech2, allFrom(gueS10, tech2))
    ];
}

const agencyNames = new Map<Agency, string>([
    [Agency.padi, 'PADI'],
    [Agency.ssi, 'SSI'],
    [Agency.tdiSdi, 'SDI/TDI'],
    [Agency.gue, 'GUE']
]);

export class CertificationCatalog {
    public static readonly all: Certification[] = entries;

    public static byId(id: string): Certification | undefined {
        return CertificationCatalog.all.find(c => c.id === id);
    }

    /** Catalog order, unknown ids dropped. */
    public static byIds(ids: string[]): Certification[] {
        return CertificationCatalog.all.filter(c => ids.includes(c.id));
    }

    public static byAgency(agency: Agency): Certification[] {
        return CertificationCatalog.all
            .filter(c => c.agency === agency)
            .sort((a, b) => a.level - b.level);
    }

    public static agencies(): Agency[] {
        return Array.from(agencyNames.keys());
    }

    public static agencyName(agency: Agency): string {
        return agencyNames.get(agency) ?? agency;
    }
}
