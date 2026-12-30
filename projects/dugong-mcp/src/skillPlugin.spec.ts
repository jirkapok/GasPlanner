import { readFileSync } from 'node:fs';
import manifest from '../manifest.json';
import plugin from '../skill/.claude-plugin/plugin.json';

describe('Claude plugin of the Skill and MCP bundle manifest', () => {
    const skill = readFileSync(new URL('../skill/SKILL.md', import.meta.url), 'utf8');

    it('has the name of the Skill', () => {
        const name = /^name: (.*)$/m.exec(skill)?.[1].trim();

        expect(plugin.name).toBe(name);
    });

    it('has the version of the MCP server', () => {
        expect(plugin.version).toBe(manifest.version);
    });

    // the file is copied next to both manifests by build/build-mcp.ps1
    it('has the project icon', () => {
        expect(manifest.icon).toBe('icon.png');
        expect(plugin.icon).toBe('./icon.png');
    });
});
