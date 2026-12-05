export enum Agency {
    padi = 'padi',
    ssi = 'ssi',
    tdiSdi = 'tdi',
    gue = 'gue'
}

/** Composition of a breathing gas as fractions 0-1. */
export interface GasFraction {
    fO2: number;
    fHe: number;
}

/**
 * All values metric, deco times in seconds, gases as fractions.
 * undefined = not limited by the agency, or no verified value exists (spec D3).
 * No ppO2 (D17) and no deco gas count (D18) fields.
 */
export interface CertificationLimits {
    /** m, certified/recommended depth (D4) */
    maxDepth?: number;
    /** false = no-stop diving only */
    decoAllowed?: boolean;
    /** s of mandatory stop time, excluding safety stop */
    maxDecoTime?: number;
    /** s, stricter limit when no deco gas is used */
    maxDecoTimeBackGasOnly?: number;
    maxO2?: number;
    /** lowest fO2 allowed (hypoxic limit) */
    minO2?: number;
    /** false = no helium. Independent of decoAllowed */
    heliumAllowed?: boolean;
    maxHe?: number;
}

/** One source URL per defined limit (D3). Keys exactly match the defined keys of limits. */
export type CertificationSources = { [K in keyof CertificationLimits]?: string };

export interface Certification {
    /** persisted, never rename */
    id: string;
    agency: Agency;
    /** display name as the agency spells it (brand name, not translated) */
    name: string;
    /** ordering inside the agency ladder */
    level: number;
    /** standards edition the values come from */
    edition: string;
    /** grants gas permissions only, never covers a dive (D5) */
    gasOnly?: boolean;
    limits: CertificationLimits;
    /** maintainers only, not shown in UI */
    sources: CertificationSources;
}

export enum ViolationKind {
    maxDepth,
    decoNotAllowed,
    maxDecoTime,
    maxO2,
    minO2,
    helium,
    maxHe,
    /** deco gas allowed by no selected cert */
    decoGas,
    /** only gas-only certs selected (D5) */
    noDiveCert
}

export interface CertificationViolation {
    kind: ViolationKind;
    /** undefined for decoNotAllowed, helium, decoGas, noDiveCert */
    limit?: number;
    actual?: number;
    /** for gas kinds */
    gas?: GasFraction;
}
