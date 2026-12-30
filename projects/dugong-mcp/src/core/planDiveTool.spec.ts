import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { EventType, PlanningTasks } from 'scuba-physics';
import { planDive } from './planDive';
import { chartViewUri } from './chartViewResource';
import { disclaimer } from './planDiveResult';
import { createServer } from './server';
import { connectClient } from './testing/client.testing';
import { decodeQrPng } from './testing/qr.testing';

describe('plan_dive MCP tool', () => {
    const chartViewScript = '';
    const air18m20min = { depth: 18, bottomTime: 20, tanks: [{ size: 15, startPressure: 200, o2: 21 }] };
    let client: Client;

    beforeEach(async () => {
        client = await connectClient(createServer(chartViewScript));
    });

    const textOf = (response: Awaited<ReturnType<Client['callTool']>>): string =>
        (response.content as { type: string; text: string }[]).map(c => c.text).join('\n');

    it('lists plan_dive tool', async () => {
        const tools = (await client.listTools()).tools;
        expect(tools.map(t => t.name)).toEqual(['plan_dive']);
        expect(tools[0].description).toContain('disclaimer');
        expect(tools[0].inputSchema.properties).toHaveProperty('depth');
    });

    it('instructs about multilevel dives and the link', async () => {
        const description = (await client.listTools()).tools[0].description;
        expect(description).toContain('ask the user for the travel times');
        expect(description).toContain('shareUrl');
        expect(description).toContain('profileTable');
        // the AI can't tell, whether its client shows the chart
        expect(description).toContain('don\'t claim the user sees it');
        expect(description).not.toContain('Multilevel, repetitive');
    });

    it('plans a dive', async () => {
        const response = await client.callTool({ name: 'plan_dive', arguments: air18m20min });
        expect(response.isError).toBeFalsy();
        const { chart, ...expected } = planDive(air18m20min);
        expect(response.structuredContent).toEqual(expected);
        expect(response._meta).toEqual({ chart });
        expect(textOf(response)).toContain(disclaimer);
    });

    interface Content {
        type: string;
        data?: string;
        mimeType?: string;
    }

    // the chart data are only for the view, the AI would pay for them with tokens
    it('returns the chart data to the view only', async () => {
        const tool = (await client.listTools()).tools[0];
        const response = await client.callTool({ name: 'plan_dive', arguments: air18m20min });

        expect(tool.outputSchema?.properties).not.toHaveProperty('chart');
        expect(tool.outputSchema?.properties).toHaveProperty('profileTable');
        expect(response.structuredContent).toHaveProperty('profileTable');
        expect(response.structuredContent).not.toHaveProperty('chart');
        expect(response._meta).toHaveProperty('chart.segments');
    });

    it('returns the QR code of the link as image', async () => {
        const response = await client.callTool({ name: 'plan_dive', arguments: air18m20min });
        const image = (response.content as Content[])[1];
        expect([image.type, image.mimeType]).toEqual(['image', 'image/png']);
        const png = Uint8Array.from(atob(image.data ?? ''), c => c.charCodeAt(0));
        expect(decodeQrPng(png)).toBe((response.structuredContent as { shareUrl: string }).shareUrl);
    });

    it('returns no image without link', async () => {
        const response = await client.callTool({ name: 'plan_dive', arguments: { ...air18m20min, diver: { rmv: 61 } } });
        expect(response.isError).toBeFalsy();
        expect((response.content as Content[]).map(c => c.type)).toEqual(['text']);
    });

    it('plans a shallow dive without decompression limit', async () => {
        const shallow = { depth: 5, bottomTime: 60, tanks: [{ size: 15, startPressure: 200, o2: 21 }] };
        const response = await client.callTool({ name: 'plan_dive', arguments: shallow });
        expect(response.isError).toBeFalsy();
        expect((response.structuredContent as { noDecoLimit: number | null }).noDecoLimit).toBeNull();
    });

    it('rejects invalid input with readable message', async () => {
        const response = await client.callTool({ name: 'plan_dive', arguments: { ...air18m20min, depth: 0 } });
        expect(response.isError).toBe(true);
        expect(textOf(response)).toContain('depth');
    });

    // validated open circuit input can't produce an algorithm error, the profile errors come only from invalid plans
    it('explains a plan which can\'t be calculated', async () => {
        vi.spyOn(PlanningTasks, 'calculateDecompression').mockReturnValue({
            diveId: 1,
            profile: {
                segments: [], finalTissues: [],
                errors: [{ timeStamp: 0, depth: 0, type: EventType.error, message: 'At least one bottom gas has to be defined.' }]
            }
        });
        const response = await client.callTool({ name: 'plan_dive', arguments: air18m20min });
        expect(response.isError).toBeFalsy();
        expect(textOf(response)).toContain('At least one bottom gas has to be defined.');
        expect(textOf(response)).toContain(disclaimer);
    });
});

describe('Profile chart view resource', () => {
    let client: Client;

    beforeEach(async () => {
        const server = createServer('const view = "</script></SCRIPT>";');
        client = await connectClient(server);
    });

    const readView = async (): Promise<{ mimeType?: string; text: string }> => {
        const response = await client.readResource({ uri: chartViewUri });
        return response.contents[0] as { mimeType?: string; text: string };
    };

    it('is declared by the plan_dive tool', async () => {
        const tool = (await client.listTools()).tools[0];

        expect(tool._meta).toMatchObject({ ui: { resourceUri: chartViewUri } });
    });

    it('is an MCP app with the view script and without network access', async () => {
        const view = await readView();

        expect(view.mimeType).toBe('text/html;profile=mcp-app');
        expect(view.text).toContain('const view = ');
        expect(view.text).not.toMatch(/(src|href)=|https?:\/\//);
    });

    it('keeps the script inside its tag', async () => {
        const view = await readView();

        expect(view.text.match(/<\/script>/gi)).toHaveLength(1);
    });
});
