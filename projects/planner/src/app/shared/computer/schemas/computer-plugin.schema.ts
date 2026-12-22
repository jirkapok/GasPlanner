import { z } from 'zod';
import {
    durationPatternSchema,
    fontStyleSchema,
    fontWeightSchema,
    nonEmptyStringSchema,
    pluginSlugIdSchema,
    relativeFontPathSchema,
    relativeRasterImagePathSchema,
    roundingModeSchema,
    schemaVersionSchema,
    semVerSchema,
    textAlignSchema,
    textBaselineSchema,
    textElementSourceSchema,
    textTransformSchema,
    valueFormatTypeSchema,
    warningAnimationTypeSchema,
    warningConflictStrategySchema,
} from './common.schema';

/**
 * Declarative Zod schema for GasPlanner dive computer plugins (plugin.json, schemaVersion 1.0).
 * Acts as the single source of truth for TypeScript types and runtime validation.
 */

export const fontAssetSchema = z.strictObject({
    family: nonEmptyStringSchema(),
    src: relativeFontPathSchema,
    weight: z.union([nonEmptyStringSchema(), z.number().min(1).max(1000)]).optional(),
    style: fontStyleSchema.optional(),
});

export const screenCanvasSchema = z.strictObject({
    width: z.number().positive(),
    height: z.number().positive(),
});

export const screenBackgroundSchema = z.strictObject({
    image: relativeRasterImagePathSchema.optional(),
    color: z.string().min(1).optional(),
});

export const screenViewportSchema = z.strictObject({
    x: z.number(),
    y: z.number(),
    width: z.number().positive(),
    height: z.number().positive(),
    borderRadius: z.number().nonnegative().optional(),
    clip: z.boolean().optional(),
    backgroundColor: z.string().min(1).optional(),
});

export const textStyleSchema = z.strictObject({
    fontFamily: z.string().min(1).optional(),
    fontSize: z.number().positive().optional(),
    fontWeight: fontWeightSchema.optional(),
    fontStyle: fontStyleSchema.optional(),
    color: z.string().min(1).optional(),
    letterSpacing: z.number().optional(),
    opacity: z.number().min(0).max(1).optional(),
    tabularNums: z.boolean().optional(),
    align: textAlignSchema.optional(),
    baseline: textBaselineSchema.optional(),
    textTransform: textTransformSchema.optional(),
});

export const valueFormatSchema = z.strictObject({
    type: valueFormatTypeSchema.optional(),
    decimals: z.int().min(0).max(6).optional(),
    rounding: roundingModeSchema.optional(),
    padStart: z.int().min(0).max(12).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    scale: z.number().optional(),
    durationPattern: durationPatternSchema.optional(),
    template: z.string().optional(),
    prefix: z.string().optional(),
    suffix: z.string().optional(),
    emptyText: z.string().optional(),
    infinityText: z.string().optional(),
    zeroText: z.string().optional(),
});

export const textElementSchema = textStyleSchema.extend({
    id: nonEmptyStringSchema(),
    source: textElementSourceSchema,
    staticText: z.string().optional(),
    x: z.number(),
    y: z.number(),
    maxWidth: z.number().positive().optional(),
    rotation: z.number().optional(),
    format: valueFormatSchema.optional(),
    hideWhenEmpty: z.boolean().optional(),
});

export const warningAnimationSchema = z.strictObject({
    type: warningAnimationTypeSchema,
    intervalMs: z.number().positive().optional(),
});

export const warningStyleSchema = textStyleSchema.extend({
    backgroundColor: z.string().min(1).optional(),
    borderColor: z.string().min(1).optional(),
    borderWidth: z.number().nonnegative().optional(),
    lineHeight: z.number().positive().optional(),
});

export const warningZoneSchema = z.strictObject({
    id: nonEmptyStringSchema(),
    x: z.number(),
    y: z.number(),
    width: z.number().positive(),
    height: z.number().positive(),
    borderRadius: z.number().nonnegative().optional(),
    padding: z.number().nonnegative().optional(),
    defaultStyle: warningStyleSchema.optional(),
});

export const warningRuleSchema = z.strictObject({
    zoneId: nonEmptyStringSchema(),
    enabled: z.boolean().optional(),
    priority: z.number(),
    message: z.string(),
    style: warningStyleSchema.optional(),
    animation: warningAnimationSchema.optional(),
    displaySeconds: z.number().positive().optional(),
});

export const warningRulesSchema = z.strictObject({
    highPpO2: warningRuleSchema.optional(),
    lowPpO2: warningRuleSchema.optional(),
    brokenCeiling: warningRuleSchema.optional(),
    gasSwitch: warningRuleSchema.optional(),
    highAscentSpeed: warningRuleSchema.optional(),
    decoEntry: warningRuleSchema.optional(),
    gasReserve: warningRuleSchema.optional(),
});

export const warningsSchema = z.strictObject({
    conflictStrategy: warningConflictStrategySchema.optional(),
    cycleIntervalMs: z.number().positive().optional(),
    defaultDisplaySeconds: z.number().positive().optional(),
    zones: z.array(warningZoneSchema),
    rules: warningRulesSchema,
    fallbackRule: warningRuleSchema.optional(),
}).superRefine((warnings, ctx) => {
    const zoneIds = new Set<string>();

    warnings.zones.forEach((zone, index) => {
        if (zoneIds.has(zone.id)) {
            ctx.addIssue({
                code: 'custom',
                path: ['zones', index, 'id'],
                message: `Duplicate warning zone id "${zone.id}".`,
                params: { errorCode: 'DUPLICATE_ID' },
            });
        } else {
            zoneIds.add(zone.id);
        }
    });

    for (const [warningType, rule] of Object.entries(warnings.rules)) {
        if (rule && !zoneIds.has(rule.zoneId)) {
            ctx.addIssue({
                code: 'custom',
                path: ['rules', warningType, 'zoneId'],
                message: `Warning rule references unknown zoneId "${rule.zoneId}".`,
                params: { errorCode: 'BROKEN_REFERENCE' },
            });
        }
    }

    if (warnings.fallbackRule && !zoneIds.has(warnings.fallbackRule.zoneId)) {
        ctx.addIssue({
            code: 'custom',
            path: ['fallbackRule', 'zoneId'],
            message: `Warning rule references unknown zoneId "${warnings.fallbackRule.zoneId}".`,
            params: { errorCode: 'BROKEN_REFERENCE' },
        });
    }
});

export const screenConfigSchema = z.strictObject({
    id: nonEmptyStringSchema(),
    name: nonEmptyStringSchema(),
    canvas: screenCanvasSchema,
    background: screenBackgroundSchema,
    viewport: screenViewportSchema,
    defaults: textStyleSchema.optional(),
    texts: z.array(textElementSchema),
    warnings: warningsSchema.optional(),
}).superRefine((screen, ctx) => {
    const seenTextIds = new Set<string>();

    screen.texts.forEach((element, index) => {
        if (seenTextIds.has(element.id)) {
            ctx.addIssue({
                code: 'custom',
                path: ['texts', index, 'id'],
                message: `Duplicate text id "${element.id}".`,
                params: { errorCode: 'DUPLICATE_ID' },
            });
        } else {
            seenTextIds.add(element.id);
        }
    });
});

export const computerPluginConfigSchema = z.strictObject({
    schemaVersion: schemaVersionSchema,
    id: pluginSlugIdSchema,
    name: nonEmptyStringSchema(80),
    manufacturer: nonEmptyStringSchema(80),
    version: semVerSchema,
    author: z.string().max(120).optional(),
    description: z.string().max(500).optional(),
    license: z.string().max(80).optional(),
    thumbnail: relativeRasterImagePathSchema.optional(),
    fonts: z.array(fontAssetSchema).optional(),
    defaultScreenId: nonEmptyStringSchema(),
    screens: z.array(screenConfigSchema).min(1),
}).superRefine((config, ctx) => {
    const screenIds = new Set<string>();

    config.screens.forEach((screen, index) => {
        if (screenIds.has(screen.id)) {
            ctx.addIssue({
                code: 'custom',
                path: ['screens', index, 'id'],
                message: `Duplicate screen id "${screen.id}".`,
                params: { errorCode: 'DUPLICATE_ID' },
            });
        } else {
            screenIds.add(screen.id);
        }
    });

    if (screenIds.size > 0 && !screenIds.has(config.defaultScreenId)) {
        ctx.addIssue({
            code: 'custom',
            path: ['defaultScreenId'],
            message: `defaultScreenId "${config.defaultScreenId}" does not match any screen id in screens[].`,
            params: { errorCode: 'BROKEN_REFERENCE' },
        });
    }
});

export type FontAssetConfig = z.infer<typeof fontAssetSchema>;
export type ScreenCanvasConfig = z.infer<typeof screenCanvasSchema>;
export type ScreenBackgroundConfig = z.infer<typeof screenBackgroundSchema>;
export type ScreenViewportConfig = z.infer<typeof screenViewportSchema>;
export type TextStyleConfig = z.infer<typeof textStyleSchema>;
export type ValueFormatConfig = z.infer<typeof valueFormatSchema>;
export type TextElementConfig = z.infer<typeof textElementSchema>;
export type WarningAnimationConfig = z.infer<typeof warningAnimationSchema>;
export type WarningStyleConfig = z.infer<typeof warningStyleSchema>;
export type WarningZoneConfig = z.infer<typeof warningZoneSchema>;
export type WarningRuleConfig = z.infer<typeof warningRuleSchema>;
export type WarningsConfig = z.infer<typeof warningsSchema>;
export type ScreenConfig = z.infer<typeof screenConfigSchema>;
export type ComputerPluginConfig = z.infer<typeof computerPluginConfigSchema>;
