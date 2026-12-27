import { Time } from '../physics/Time';
import { Certification, CertificationLimits, GasLimit } from './Certification';

/* Sources of the limits are listed in doc/links.md, chapter Certification limits */

const minutes = (count: number): number => Time.oneMinute * count;

/** All catalog courses are open circuit courses */
const cert = (name: string, limits: CertificationLimits): Certification => ({
    name,
    limits: { ...limits, ccrAllowed: false }
});

const noDeco = 0;

const entries: Certification[] = [
    // PADI
    cert('PADI Open Water', { maxDepth: 18, maxDecoTime: noDeco }),
    cert('PADI Advanced Open Water', { maxDepth: 30, maxDecoTime: noDeco }),
    cert('PADI Deep', { maxDepth: 40, maxDecoTime: noDeco, gasLimit: GasLimit.airOnly }),
    cert('PADI Tec 40', { maxDepth: 40, maxDecoTime: minutes(15), gasLimit: GasLimit.normoxicTrimix }),
    cert('PADI Tec 45', { maxDepth: 45 }),
    cert('PADI Tec 50', { maxDepth: 50, gasLimit: GasLimit.normoxicTrimix }),
    cert('PADI Tec Trimix 65', { maxDepth: 65, gasLimit: GasLimit.normoxicTrimix }),
    cert('PADI Tec Trimix', { maxDepth: 90, gasLimit: GasLimit.hypoxicTrimix }),
    // SSI
    cert('SSI Open Water', { maxDepth: 18, maxDecoTime: noDeco, gasLimit: GasLimit.airOnly }),
    cert('SSI Advanced Open Water', { maxDepth: 30, maxDecoTime: noDeco, gasLimit: GasLimit.airOnly }),
    cert('SSI Deep Diving', { maxDepth: 40, maxDecoTime: noDeco, gasLimit: GasLimit.nitroxMax100 }),
    cert('SSI Decompression Diving', { maxDepth: 40, maxDecoTime: minutes(15), gasLimit: GasLimit.nitroxMax40 }),
    cert('SSI Extended Range Nitrox', { maxDepth: 40, maxDecoTime: minutes(15), gasLimit: GasLimit.nitroxMax100 }),
    cert('SSI Extended Range', { maxDepth: 45, maxDecoTime: minutes(25), gasLimit: GasLimit.nitroxMax100 }),
    cert('SSI Extended Range Trimix', { maxDepth: 45, maxDecoTime: minutes(25), gasLimit: GasLimit.normoxicTrimix }),
    cert('SSI Technical Extended Range', { maxDepth: 50, gasLimit: GasLimit.nitroxMax100 }),
    cert('SSI TER Trimix', { maxDepth: 60, gasLimit: GasLimit.normoxicTrimix }),
    cert('SSI Hypoxic Trimix', { maxDepth: 100, gasLimit: GasLimit.hypoxicTrimix }),
    // SDI / TDI
    cert('SDI Open Water', { maxDepth: 18, maxDecoTime: noDeco, gasLimit: GasLimit.airOnly }),
    cert('SDI Advanced Adventure', { maxDepth: 30, maxDecoTime: noDeco }),
    cert('SDI Deep', { maxDepth: 40, maxDecoTime: noDeco }),
    cert('TDI Advanced Nitrox', { maxDepth: 40, maxDecoTime: noDeco, gasLimit: GasLimit.nitroxMax100 }),
    cert('TDI Decompression Procedures', { maxDepth: 45, gasLimit: GasLimit.nitroxMax100 }),
    cert('TDI Extended Range', { maxDepth: 55, gasLimit: GasLimit.nitroxMax100 }),
    cert('TDI Trimix', { maxDepth: 60, gasLimit: GasLimit.normoxicTrimix }),
    cert('TDI Advanced Trimix', { maxDepth: 100, gasLimit: GasLimit.hypoxicTrimix }),
    // GUE
    cert('GUE Open Water (Rec 1)', { maxDepth: 21, maxDecoTime: noDeco, gasLimit: GasLimit.nitroxMax100 }),
    cert('GUE Advanced Open Water (Rec 2)', { maxDepth: 30, maxDecoTime: noDeco, gasLimit: GasLimit.normoxicTrimix }),
    cert('GUE Master Diver (Rec 3)', { maxDepth: 40, maxDecoTime: minutes(15), gasLimit: GasLimit.normoxicTrimix }),
    cert('GUE Tech 1', { maxDepth: 51, maxDecoTime: minutes(30), gasLimit: GasLimit.hypoxicTrimix }),
    cert('GUE Tech 2', { maxDepth: 75, maxDecoTime: minutes(90), gasLimit: GasLimit.hypoxicTrimix })
];

export class CertificationCatalog {
    /** In agency order PADI, SSI, SDI/TDI, GUE, each by course level */
    public static readonly all: Certification[] = entries;
}
