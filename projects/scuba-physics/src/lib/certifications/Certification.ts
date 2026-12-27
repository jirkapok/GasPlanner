/** Composition of a breathing gas as fractions 0-1. */
export interface GasFraction {
    fO2: number;
    fHe: number;
}

/** Breathing gases allowed by a certification, each value includes all values before it. */
export enum GasLimit {
    /** O2 21 %, no helium */
    airOnly = 'airOnly',
    /** O2 21-40 %, no helium */
    nitroxMax40 = 'nitroxMax40',
    /** O2 0-100 %, no helium */
    nitroxMax100 = 'nitroxMax100',
    /** all nitrox gases and helium mixes with O2 at least 18 % */
    normoxicTrimix = 'normoxicTrimix',
    /** any gas */
    hypoxicTrimix = 'hypoxicTrimix'
}

/** All values metric, deco time in seconds. undefined = not limited, so not checked. */
export interface CertificationLimits {
    /** m */
    maxDepth?: number;
    /** s of the ascent of a deco dive without the safety stop, 0 = no deco allowed */
    maxDecoTime?: number;
    gasLimit?: GasLimit;
    /** false = rebreather dives (pSCR, mCCR, eCCR) are not allowed */
    ccrAllowed?: boolean;
}

export interface Certification {
    /** display name including the agency, brand name, not translated */
    name: string;
    limits: CertificationLimits;
}

export enum ViolationKind {
    maxDepth,
    decoNotAllowed,
    maxDecoTime,
    gas,
    ccr
}

export interface CertificationViolation {
    kind: ViolationKind;
    /** maxDepth [m] or maxDecoTime [s] */
    limit?: number;
    actual?: number;
    /** for gas kind */
    gas?: GasFraction;
    gasLimit?: GasLimit;
}
