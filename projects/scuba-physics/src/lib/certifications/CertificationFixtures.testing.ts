import { Time } from '../physics/Time';
import { Agency, Certification, CertificationLimits, GasFraction } from './Certification';

const fixture = (id: string, agency: Agency, level: number, limits: CertificationLimits, gasOnly = false): Certification => ({
    id, agency, name: id, level, edition: 'fixture', limits, sources: {}, gasOnly
});

/** Spec §4 fixture values. tdiDeco.maxO2 = 0.40 differs from the live catalog on purpose. */
export class Fixtures {
    public static readonly tdiDeco = fixture('tdi.deco', Agency.tdiSdi, 6,
        { maxDepth: 45, decoAllowed: true, maxO2: 0.4, heliumAllowed: false });
    public static readonly tdiAdvEan = fixture('tdi.advean', Agency.tdiSdi, 5,
        { maxDepth: 40, decoAllowed: false, minO2: 0.21, maxO2: 1, heliumAllowed: false });
    public static readonly gueRec2 = fixture('gue.rec2', Agency.gue, 2,
        { maxDepth: 30, decoAllowed: false, maxO2: 0.32, maxHe: 0.3 });
    public static readonly padiTec40 = fixture('padi.tec40', Agency.padi, 5, {
        maxDepth: 40, decoAllowed: true, maxDecoTime: Time.oneMinute * 15,
        maxDecoTimeBackGasOnly: Time.oneMinute * 10, minO2: 0.21, maxO2: 0.5, maxHe: 0.35
    });
    public static readonly padiOw = fixture('padi.ow', Agency.padi, 1, { maxDepth: 18, decoAllowed: false });
    public static readonly ssiAow = fixture('ssi.aow', Agency.ssi, 2,
        { maxDepth: 30, decoAllowed: false, maxO2: 0.21, heliumAllowed: false });
    public static readonly padiEan = fixture('padi.ean', Agency.padi, 4, { maxO2: 0.4, heliumAllowed: false }, true);
    public static readonly ssiEan = fixture('ssi.ean', Agency.ssi, 4, { maxO2: 0.32, heliumAllowed: false }, true);
}

export const air: GasFraction = { fO2: 0.209, fHe: 0 };
export const ean25: GasFraction = { fO2: 0.25, fHe: 0 };
export const ean32: GasFraction = { fO2: 0.32, fHe: 0 };
export const ean36: GasFraction = { fO2: 0.36, fHe: 0 };
export const ean50: GasFraction = { fO2: 0.5, fHe: 0 };
export const oxygen: GasFraction = { fO2: 1, fHe: 0 };
export const trimix2135: GasFraction = { fO2: 0.21, fHe: 0.35 };
export const triox3030: GasFraction = { fO2: 0.3, fHe: 0.3 };

export const minutes = (count: number): number => Time.oneMinute * count;
