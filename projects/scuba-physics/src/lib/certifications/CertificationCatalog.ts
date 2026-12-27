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
    // IANTD
    cert('IANTD Open Water Diver', { maxDepth: 18, maxDecoTime: noDeco }),
    cert('IANTD Advanced Open Water Diver', { maxDepth: 30 }),
    cert('IANTD Advanced EANx Diver', { maxDepth: 45, gasLimit: GasLimit.nitroxMax100 }),
    cert('IANTD Technical Diver', { maxDepth: 55, gasLimit: GasLimit.nitroxMax100 }),
    cert('IANTD Normoxic Trimix Diver', { maxDepth: 60, gasLimit: GasLimit.normoxicTrimix }),
    cert('IANTD Normoxic Trimix Plus Diver', { maxDepth: 75, gasLimit: GasLimit.normoxicTrimix }),
    cert('IANTD Trimix Diver', { maxDepth: 100, gasLimit: GasLimit.hypoxicTrimix }),
    // NAUI
    cert('NAUI Open Water Scuba Diver', { maxDepth: 18, maxDecoTime: noDeco }),
    cert('NAUI Advanced Open Water Scuba Diver', { maxDepth: 40, maxDecoTime: noDeco }),
    cert('NAUI Deep Diver', { maxDepth: 40, maxDecoTime: noDeco }),
    cert('NAUI Technical Decompression Diver', { maxDepth: 46, gasLimit: GasLimit.nitroxMax100 }),
    cert('NAUI Helitrox Diver', { maxDepth: 52, gasLimit: GasLimit.normoxicTrimix }),
    cert('NAUI Trimix I Diver', { maxDepth: 60, gasLimit: GasLimit.normoxicTrimix }),
    cert('NAUI Trimix II Diver', { maxDepth: 100, gasLimit: GasLimit.hypoxicTrimix }),
    // BSAC, nitrox up to 36 % is the closest gas limit nitroxMax40
    cert('BSAC Ocean Diver', { maxDepth: 20, gasLimit: GasLimit.nitroxMax40 }),
    cert('BSAC Advanced Ocean Diver', { maxDepth: 30, maxDecoTime: noDeco, gasLimit: GasLimit.nitroxMax40 }),
    cert('BSAC Sports Diver', { maxDepth: 40, gasLimit: GasLimit.nitroxMax40 }),
    cert('BSAC Accelerated Decompression Procedures', { maxDepth: 40, gasLimit: GasLimit.nitroxMax100 }),
    cert('BSAC Deeper Diver', { maxDepth: 50, gasLimit: GasLimit.normoxicTrimix }),
    cert('BSAC Sport Mixed Gas Diver', { maxDepth: 50, maxDecoTime: minutes(45), gasLimit: GasLimit.normoxicTrimix }),
    cert('BSAC Advanced Mixed Gas Diver', { maxDepth: 80, maxDecoTime: minutes(60), gasLimit: GasLimit.hypoxicTrimix }),
    // CMAS
    cert('CMAS One Star Diver', { maxDepth: 20, maxDecoTime: noDeco }),
    cert('CMAS Two Star Diver', { maxDepth: 30 }),
    cert('CMAS Normoxic Trimix Diver', { maxDepth: 60, gasLimit: GasLimit.normoxicTrimix }),
    cert('CMAS Advanced Trimix Diver', { maxDepth: 100, gasLimit: GasLimit.hypoxicTrimix }),
    // RAID
    cert('RAID Open Water 20', { maxDepth: 18 }),
    cert('RAID Advanced 35', { maxDepth: 35 }),
    cert('RAID Deep 40', { maxDepth: 40 }),
    cert('RAID Decompression Diver', { maxDepth: 45, gasLimit: GasLimit.nitroxMax100 }),
    cert('RAID Trimix Decompression Diver', { maxDepth: 45, gasLimit: GasLimit.normoxicTrimix }),
    cert('RAID Advanced Decompression', { maxDepth: 50, gasLimit: GasLimit.nitroxMax100 }),
    cert('RAID Extended Decompression', { maxDepth: 55 }),
    cert('RAID Normoxic Trimix Decompression', { maxDepth: 60, gasLimit: GasLimit.normoxicTrimix }),
    cert('RAID Limited Hypoxic Trimix', { maxDepth: 80, gasLimit: GasLimit.hypoxicTrimix }),
    cert('RAID Hypoxic Trimix', { maxDepth: 100, gasLimit: GasLimit.hypoxicTrimix }),
    // GUE
    cert('GUE Open Water (Rec 1)', { maxDepth: 21, maxDecoTime: noDeco, gasLimit: GasLimit.nitroxMax100 }),
    cert('GUE Advanced Open Water (Rec 2)', { maxDepth: 30, maxDecoTime: noDeco, gasLimit: GasLimit.normoxicTrimix }),
    cert('GUE Master Diver (Rec 3)', { maxDepth: 40, maxDecoTime: minutes(15), gasLimit: GasLimit.normoxicTrimix }),
    cert('GUE Fundamentals', { maxDepth: 30, gasLimit: GasLimit.nitroxMax40 }),
    cert('GUE Tech 1', { maxDepth: 51, maxDecoTime: minutes(30), gasLimit: GasLimit.normoxicTrimix }),
    cert('GUE Tech 2', { maxDepth: 75, maxDecoTime: minutes(90), gasLimit: GasLimit.hypoxicTrimix }),
    // UTD, nitrox 32 % is the closest gas limit nitroxMax40
    cert('UTD Recreational Diver 1', { maxDepth: 18, maxDecoTime: noDeco, gasLimit: GasLimit.nitroxMax40 }),
    cert('UTD Recreational Diver 2', { maxDepth: 30, gasLimit: GasLimit.nitroxMax40 }),
    cert('UTD Recreational Diver 3', { maxDepth: 39, gasLimit: GasLimit.normoxicTrimix }),
    cert('UTD Essentials of Rec/Tec', { maxDepth: 30, gasLimit: GasLimit.nitroxMax40 }),
    cert('UTD Techreational Diver', { maxDepth: 39, maxDecoTime: minutes(30), gasLimit: GasLimit.normoxicTrimix }),
    cert('UTD Tech 1 Diver', { maxDepth: 48, maxDecoTime: minutes(30), gasLimit: GasLimit.normoxicTrimix }),
    cert('UTD Tech 2 Diver', { maxDepth: 60, maxDecoTime: minutes(60), gasLimit: GasLimit.normoxicTrimix }),
    cert('UTD Tech 3 Diver', { maxDepth: 75, gasLimit: GasLimit.hypoxicTrimix }),
    // PADI - last one, because of its reputation
    cert('PADI Open Water', { maxDepth: 18, maxDecoTime: noDeco }),
    cert('PADI Advanced Open Water', { maxDepth: 30, maxDecoTime: noDeco }),
    cert('PADI Deep', { maxDepth: 40, maxDecoTime: noDeco, gasLimit: GasLimit.airOnly }),
    cert('PADI Tec 40', { maxDepth: 40, maxDecoTime: minutes(15), gasLimit: GasLimit.normoxicTrimix }),
    cert('PADI Tec 45', { maxDepth: 45 }),
    cert('PADI Tec 50', { maxDepth: 50, gasLimit: GasLimit.normoxicTrimix }),
    cert('PADI Tec Trimix 65', { maxDepth: 65, gasLimit: GasLimit.normoxicTrimix }),
    cert('PADI Tec Trimix', { maxDepth: 90, gasLimit: GasLimit.hypoxicTrimix })
];

export class CertificationCatalog {
    /** In agency order PADI, SSI, SDI/TDI, GUE, NAUI, BSAC, CMAS, IANTD, RAID, UTD, each by course level */
    public static readonly all: Certification[] = entries;
}
