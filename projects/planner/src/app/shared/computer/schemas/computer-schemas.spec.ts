import {
    computerPluginConfigSchema,
    computerPluginManifestSchema,
    isSafeFontPath,
    isSafeRasterImagePath,
    isSafeRelativePath,
    normalizeRelativePath,
} from './index';

describe('Dive computer Zod schemas', () => {
    const validPlugin = () => ({
        schemaVersion: '1.0',
        id: 'mares-quad-ci',
        name: 'Quad Ci',
        manufacturer: 'Mares',
        version: '1.0.0',
        defaultScreenId: 'full-display',
        screens: [
            {
                id: 'full-display',
                name: 'Full Display',
                canvas: { width: 480, height: 434 },
                background: { image: 'screens/full.png', color: '#111418' },
                viewport: { x: 72, y: 108, width: 336, height: 226, borderRadius: 4, clip: true },
                texts: [
                    {
                        id: 'depth',
                        source: 'depth' as const,
                        x: 152,
                        y: 12,
                        fontSize: 52,
                        align: 'end' as const,
                        format: { type: 'number' as const, decimals: 1 },
                    },
                ],
                warnings: {
                    conflictStrategy: 'highestPriority' as const,
                    zones: [
                        { id: 'bottomBar', x: 0, y: 182, width: 336, height: 44 },
                    ],
                    rules: {
                        brokenCeiling: {
                            zoneId: 'bottomBar',
                            priority: 100,
                            message: 'DECO STOP!',
                            animation: { type: 'blink' as const, intervalMs: 800 },
                        },
                    },
                },
            },
        ],
    });

    it('parses a valid plugin configuration and rejects broken references', () => {
        expect(computerPluginConfigSchema.safeParse(validPlugin()).success).toBe(true);

        const brokenDefault = { ...validPlugin(), defaultScreenId: 'missing' };
        const result = computerPluginConfigSchema.safeParse(brokenDefault);
        expect(result.success).toBe(false);
    });

    it('parses a valid manifest and rejects duplicate plugin ids', () => {
        const validManifest = {
            schemaVersion: '1.0',
            plugins: [
                {
                    id: 'mares-quad-ci',
                    name: 'Quad Ci',
                    manufacturer: 'Mares',
                    version: '1.0.0',
                    path: 'mares-quad-ci/plugin.json',
                },
            ],
        };
        expect(computerPluginManifestSchema.safeParse(validManifest).success).toBe(true);

        const duplicateManifest = {
            ...validManifest,
            plugins: [...validManifest.plugins, { ...validManifest.plugins[0] }],
        };
        expect(computerPluginManifestSchema.safeParse(duplicateManifest).success).toBe(false);
    });

    it('rejects unknown properties on plugin and manifest objects', () => {
        const pluginWithExtra = { ...validPlugin(), unknownField: true };
        expect(computerPluginConfigSchema.safeParse(pluginWithExtra).success).toBe(false);

        const manifestWithExtra = {
            schemaVersion: '1.0',
            plugins: [],
            unknownField: true,
        };
        expect(computerPluginManifestSchema.safeParse(manifestWithExtra).success).toBe(false);
    });

    it('validates and normalizes relative asset paths safely', () => {
        expect(normalizeRelativePath('./screens//full.png')).toBe('screens/full.png');
        expect(isSafeRelativePath('screens/full.png')).toBe(true);
        expect(isSafeRelativePath('../secret.png')).toBe(false);
        expect(isSafeRasterImagePath('screens/full.png')).toBe(true);
        expect(isSafeRasterImagePath('screens/vector.svg')).toBe(false);
        expect(isSafeFontPath('fonts/lcd.woff2')).toBe(true);
        expect(isSafeFontPath('fonts/lcd.otf')).toBe(false);
    });
});
