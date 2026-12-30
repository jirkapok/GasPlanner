import { readFileSync } from 'node:fs';
import manifest from '../manifest.json';
import plugin from '../skill/.claude-plugin/plugin.json';

describe('Claude plugin of the Skill', () => {
    const skill = readFileSync(new URL('../skill/SKILL.md', import.meta.url), 'utf8');

    it('has the name of the Skill', () => {
        const name = /^name: (.*)$/m.exec(skill)?.[1].trim();

        expect(plugin.name).toBe(name);
    });

    it('has the version of the MCP server', () => {
        expect(plugin.version).toBe(manifest.version);
    });

    // the file is copied next to the manifest by build/build-mcp.ps1
    it('has the project icon', () => {
        expect(plugin.icon).toBe('./icon.png');
    });
});
