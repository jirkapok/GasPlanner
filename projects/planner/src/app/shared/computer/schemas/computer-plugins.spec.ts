import manifest from '../../../../../../../computers/manifest.json';
import aqualung from '../../../../../../../computers/aqualung-i770r.json';
import mares from '../../../../../../../computers/mares-quad-ci.json';
import shearwater from '../../../../../../../computers/shearwater-peregrine.json';
import { computerPluginConfigSchema, computerPluginManifestSchema } from './index';

describe('Defined dive computer plugins', () => {
    const plugins: Record<string, unknown> = {
        'aqualung-i770r.json': aqualung,
        'mares-quad-ci.json': mares,
        'shearwater-peregrine.json': shearwater,
    };

    it('manifest lists all plugins', () => {
        const parsed = computerPluginManifestSchema.parse(manifest);
        const paths = parsed.plugins.map((p) => p.path);
        expect(paths).toEqual(Object.keys(plugins));
    });

    it('each plugin is valid and matches its manifest entry', () => {
        const parsed = computerPluginManifestSchema.parse(manifest);

        parsed.plugins.forEach((entry) => {
            const { id, name, manufacturer, version } = computerPluginConfigSchema.parse(plugins[entry.path]);
            expect({ id, name, manufacturer, version }).toEqual({
                id: entry.id,
                name: entry.name,
                manufacturer: entry.manufacturer,
                version: entry.version,
            });
        });
    });
});
