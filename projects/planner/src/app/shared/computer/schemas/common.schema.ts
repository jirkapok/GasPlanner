import { z } from 'zod';

/**
 * Shared primitives, enums, constants, and path safety rules for dive computer
 * plugin and manifest Zod schemas. Intentionally self-contained (depends only on Zod)
 * so schemas can be committed and evolved independently of runtime services.
 */

export const CURRENT_SCHEMA_VERSION = '1.0' as const;
export const SUPPORTED_SCHEMA_MAJOR = 1;

/** Default number of seconds a point-in-time warning remains visible if not overridden. */
export const DEFAULT_WARNING_DISPLAY_SECONDS = 6;

/** Default warning cycle interval in milliseconds when conflictStrategy is "cycle". */
export const DEFAULT_WARNING_CYCLE_INTERVAL_MS = 2000;

/** Default warning animation cycle duration in milliseconds. */
export const DEFAULT_WARNING_ANIMATION_INTERVAL_MS = 1000;

export const ALLOWED_IMAGE_EXTENSIONS: readonly string[] = [
    '.png',
    '.webp',
    '.jpg',
    '.jpeg',
];

export const ALLOWED_FONT_EXTENSIONS: readonly string[] = [
    '.woff2',
    '.ttf',
];

export const NEXT_STOP_TYPES = ['deco', 'safety'] as const;

export const WARNING_TYPES = [
    'highPpO2',
    'lowPpO2',
    'brokenCeiling',
    'gasSwitch',
    'highAscentSpeed',
    'decoEntry',
    'gasReserve',
] as const;

export const DATA_FIELD_KEYS = [
    'runTime',
    'depth',
    'maxDepth',
    'averageDepth',
    'ceiling',
    'ascentSpeed',
    'tissuesLoading',
    'ndl',
    'tts',
    'nextStopDepth',
    'nextStopDuration',
    'nextStopRemaining',
    'nextStopType',
    'activeGasName',
    'activeGasFO2',
    'activeGasFHe',
    'activeGasMod',
    'ppO2',
    'gfLow',
    'gfHigh',
    'timeOfDay',
    'tankPressure',
    'gtr',
    'gf99',
    'surfGf',
    'ttsPlus5',
    'deltaPlus5',
    'temperature',
] as const;

export const FONT_STYLES = ['normal', 'italic'] as const;
export const TEXT_ALIGNS = ['start', 'middle', 'end'] as const;
export const TEXT_BASELINES = ['hanging', 'middle', 'alphabetic', 'text-after-edge'] as const;
export const TEXT_TRANSFORMS = ['none', 'uppercase', 'lowercase'] as const;
export const VALUE_FORMAT_TYPES = ['number', 'duration', 'string', 'template'] as const;
export const ROUNDING_MODES = ['round', 'floor', 'ceil'] as const;
export const DURATION_PATTERNS = ['m', 'mm:ss', 'm:ss', 'hh:mm', 'hh:mm:ss', 's', 'auto'] as const;
export const WARNING_CONFLICT_STRATEGIES = ['highestPriority', 'cycle'] as const;
export const WARNING_ANIMATION_TYPES = ['none', 'blink', 'pulse', 'invert'] as const;

const URL_SCHEME_PATTERN = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SEMVER_PATTERN = /^[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const SCHEMA_VERSION_PATTERN = /^(\d+)\.(\d+)$/;

/** Strips leading "./" prefixes and collapses duplicate slashes in a relative asset path. */
export function normalizeRelativePath(rawPath: string): string {
    let normalized = rawPath.trim();

    while (normalized.startsWith('./')) {
        normalized = normalized.slice(2);
    }

    return normalized.replace(/\/{2,}/g, '/');
}

/**
 * Checks that a path is strictly relative: no leading "/", no backslashes,
 * no URL scheme, no control characters, and no ".." parent traversal segments.
 */
export function isSafeRelativePath(rawPath: string): boolean {
    if (typeof rawPath !== 'string') {
        return false;
    }

    const trimmed = rawPath.trim();
    if (trimmed.length === 0) {
        return false;
    }

    if (trimmed.startsWith('/') || trimmed.includes('\\') || URL_SCHEME_PATTERN.test(trimmed)) {
        return false;
    }

    for (let i = 0; i < trimmed.length; i++) {
        const code = trimmed.charCodeAt(i);
        if (code < 0x20 || code === 0x7f) {
            return false;
        }
    }

    return trimmed.split('/').every((segment) => segment !== '..');
}

/** Checks that a relative path points to a permitted raster image (.png, .webp, .jpg, .jpeg — never SVG). */
export function isSafeRasterImagePath(rawPath: string): boolean {
    if (!isSafeRelativePath(rawPath)) {
        return false;
    }

    const lower = rawPath.trim().toLowerCase();
    return ALLOWED_IMAGE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/** Checks that a relative path points to a permitted web font (.woff2 or .ttf). */
export function isSafeFontPath(rawPath: string): boolean {
    if (!isSafeRelativePath(rawPath)) {
        return false;
    }

    const lower = rawPath.trim().toLowerCase();
    return ALLOWED_FONT_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/** Creates a required non-blank string schema with optional maximum length. */
export function nonEmptyStringSchema(maxLength?: number): z.ZodString {
    const base = maxLength !== undefined ? z.string().min(1).max(maxLength) : z.string().min(1);
    return base.refine((val) => val.trim().length > 0, {
        message: 'Value must be a non-empty string.',
        params: { errorCode: 'MISSING_REQUIRED' },
    });
}

export const schemaVersionSchema = z.string().superRefine((val, ctx) => {
    const match = SCHEMA_VERSION_PATTERN.exec(val);
    if (!match) {
        ctx.addIssue({
            code: 'custom',
            message: `Invalid schemaVersion "${val}". Expected "<major>.<minor>" (e.g. "1.0").`,
            params: { errorCode: 'INVALID_FORMAT' },
        });
        return;
    }

    const major = parseInt(match[1], 10);
    if (major !== SUPPORTED_SCHEMA_MAJOR) {
        ctx.addIssue({
            code: 'custom',
            message: `Unsupported schemaVersion "${val}". Supported major version is ${SUPPORTED_SCHEMA_MAJOR}.x.`,
            params: { errorCode: 'UNSUPPORTED_SCHEMA_VERSION' },
        });
    }
});

export const pluginSlugIdSchema = z.string()
    .min(1)
    .max(64)
    .regex(SLUG_PATTERN, 'Invalid id. Use lowercase letters, digits, and hyphens only.');

export const semVerSchema = z.string()
    .min(1)
    .regex(SEMVER_PATTERN, 'Invalid version. Expected SemVer format (e.g. "1.0.0").');

export const relativeRasterImagePathSchema = z.string()
    .min(1)
    .superRefine((val, ctx) => {
        if (!isSafeRelativePath(val)) {
            ctx.addIssue({
                code: 'custom',
                message: 'Path must be a safe relative path without "..", leading "/", or URL schemes.',
                params: { errorCode: 'UNSAFE_PATH' },
            });
            return;
        }

        if (!isSafeRasterImagePath(val)) {
            ctx.addIssue({
                code: 'custom',
                message: `Path must reference a raster image (${ALLOWED_IMAGE_EXTENSIONS.join(', ')}); SVG images are not permitted.`,
                params: { errorCode: 'UNSUPPORTED_ASSET_TYPE' },
            });
        }
    });

export const relativeFontPathSchema = z.string()
    .min(1)
    .superRefine((val, ctx) => {
        if (!isSafeRelativePath(val)) {
            ctx.addIssue({
                code: 'custom',
                message: 'Path must be a safe relative path without "..", leading "/", or URL schemes.',
                params: { errorCode: 'UNSAFE_PATH' },
            });
            return;
        }

        if (!isSafeFontPath(val)) {
            ctx.addIssue({
                code: 'custom',
                message: `Path must reference a supported font file (${ALLOWED_FONT_EXTENSIONS.join(', ')}).`,
                params: { errorCode: 'UNSUPPORTED_ASSET_TYPE' },
            });
        }
    });

export const relativeManifestPluginPathSchema = z.string()
    .min(1)
    .superRefine((val, ctx) => {
        if (!isSafeRelativePath(val)) {
            ctx.addIssue({
                code: 'custom',
                message: 'Manifest plugin path must be a safe relative path.',
                params: { errorCode: 'UNSAFE_PATH' },
            });
            return;
        }

        if (!val.trim().toLowerCase().endsWith('.json')) {
            ctx.addIssue({
                code: 'custom',
                message: 'Manifest plugin path must reference a .json file.',
                params: { errorCode: 'INVALID_FORMAT' },
            });
        }
    });

export const nextStopTypeSchema = z.enum(NEXT_STOP_TYPES);
export const warningTypeSchema = z.enum(WARNING_TYPES);
export const dataFieldKeySchema = z.enum(DATA_FIELD_KEYS);
export const textElementSourceSchema = z.union([dataFieldKeySchema, z.literal('static')]);

export const fontStyleSchema = z.enum(FONT_STYLES);
export const fontWeightSchema = z.union([z.number().min(1).max(1000), z.enum(['normal', 'bold'])]);
export const textAlignSchema = z.enum(TEXT_ALIGNS);
export const textBaselineSchema = z.enum(TEXT_BASELINES);
export const textTransformSchema = z.enum(TEXT_TRANSFORMS);
export const valueFormatTypeSchema = z.enum(VALUE_FORMAT_TYPES);
export const roundingModeSchema = z.enum(ROUNDING_MODES);
export const durationPatternSchema = z.enum(DURATION_PATTERNS);
export const warningConflictStrategySchema = z.enum(WARNING_CONFLICT_STRATEGIES);
export const warningAnimationTypeSchema = z.enum(WARNING_ANIMATION_TYPES);

export type NextStopType = z.infer<typeof nextStopTypeSchema>;
export type WarningType = z.infer<typeof warningTypeSchema>;
export type DataFieldKey = z.infer<typeof dataFieldKeySchema>;
export type TextElementSource = z.infer<typeof textElementSourceSchema>;
export type FontStyle = z.infer<typeof fontStyleSchema>;
export type FontWeight = z.infer<typeof fontWeightSchema>;
export type TextAlign = z.infer<typeof textAlignSchema>;
export type TextBaseline = z.infer<typeof textBaselineSchema>;
export type TextTransform = z.infer<typeof textTransformSchema>;
export type ValueFormatType = z.infer<typeof valueFormatTypeSchema>;
export type RoundingMode = z.infer<typeof roundingModeSchema>;
export type DurationPattern = z.infer<typeof durationPatternSchema>;
export type WarningConflictStrategy = z.infer<typeof warningConflictStrategySchema>;
export type WarningAnimationType = z.infer<typeof warningAnimationTypeSchema>;
