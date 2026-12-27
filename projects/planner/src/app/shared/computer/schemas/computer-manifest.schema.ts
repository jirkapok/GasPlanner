import { z } from 'zod';
import {
    nonEmptyStringSchema,
    pluginSlugIdSchema,
    relativeManifestPluginPathSchema,
    relativeRasterImagePathSchema,
    schemaVersionSchema,
    semVerSchema,
} from './common.schema';

/**
 * Declarative Zod schema for the runtime dive computer plugin catalog (/assets/computers/manifest.json).
 * Acts as the single source of truth for TypeScript types and runtime validation.
 */

export const computerPluginManifestEntrySchema = z.strictObject({
    id: pluginSlugIdSchema,
    name: nonEmptyStringSchema(80),
    manufacturer: nonEmptyStringSchema(80),
    version: semVerSchema,
    path: relativeManifestPluginPathSchema,
    thumbnail: relativeRasterImagePathSchema.optional(),
});

export const computerPluginManifestSchema = z.strictObject({
    schemaVersion: schemaVersionSchema,
    plugins: z.array(computerPluginManifestEntrySchema),
}).superRefine((manifest, ctx) => {
    const seenIds = new Set<string>();

    manifest.plugins.forEach((entry, index) => {
        if (seenIds.has(entry.id)) {
            ctx.addIssue({
                code: 'custom',
                path: ['plugins', index, 'id'],
                message: `Duplicate plugin id "${entry.id}".`,
                params: { errorCode: 'DUPLICATE_ID' },
            });
        } else {
            seenIds.add(entry.id);
        }
    });
});

export type ComputerPluginManifestEntry = z.infer<typeof computerPluginManifestEntrySchema>;
export type ComputerPluginManifest = z.infer<typeof computerPluginManifestSchema>;
