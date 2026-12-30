import { fileURLToPath } from 'node:url';
import { Browser, chromium, Page } from '@playwright/test';
import { build } from 'esbuild';
import { chartViewHtml } from '../core/chartViewResource';
import { planDive } from '../core/planDive';

/** Answers the view the way an MCP Apps host does */
const hostScript = `
    window.addEventListener('message', event => {
        const send = message => event.source.postMessage({ jsonrpc: '2.0', ...message }, '*');
        if (event.data.method === 'ui/initialize') {
            const protocolVersion = event.data.params.protocolVersion;
            const hostInfo = { name: 'test host', version: '1' };
            send({ id: event.data.id, result: { protocolVersion, hostInfo, hostCapabilities: {}, hostContext: {} } });
        }
        if (event.data.method === 'ui/notifications/initialized') {
            window.sendResult = result => send({ method: 'ui/notifications/tool-result', params: result });
        }
    });
`;

interface HostWindow {
    sendResult?: (result: unknown) => void;
}

const root = fileURLToPath(new URL('../../../../', import.meta.url));

/** The same bundle as build-mcp.ps1 creates */
const bundleView = async (): Promise<string> => {
    const bundled = await build({
        entryPoints: [fileURLToPath(new URL('./chartView.ts', import.meta.url))],
        bundle: true,
        platform: 'browser',
        format: 'iife',
        write: false,
        define: { ['__DUGONG_VERSION__']: '"0.0.0-dev"' },
        alias: { 'scuba-physics': `${root}dist/scuba-physics` }
    });
    return bundled.outputFiles[0].text;
};

describe('Profile chart view', () => {
    let browser: Browser;
    let page: Page;
    let viewHtml: string;
    const errors: string[] = [];

    beforeAll(async () => {
        const script = await bundleView();
        viewHtml = chartViewHtml(script);
        browser = await chromium.launch();
    }, 60000);

    afterAll(async () => {
        await browser.close();
    });

    beforeEach(async () => {
        errors.length = 0;
        page = await browser.newPage();
        page.on('pageerror', error => errors.push(error.message));
        await page.setContent(`<script>${hostScript}</script>`);
        await page.evaluate(source => {
            const frame = document.createElement('iframe');
            frame.srcdoc = source;
            document.body.appendChild(frame);
        }, viewHtml);
        await page.waitForFunction(() => (window as HostWindow).sendResult !== undefined);
    });

    afterEach(async () => {
        await page.close();
    });

    const sendResult = (result: unknown): Promise<void> => page.evaluate(params => (window as HostWindow).sendResult?.(params), result);

    const dive = planDive({ depth: 30, bottomTime: 40, tanks: [{ size: 15, startPressure: 200, o2: 21 }] });
    const toolResult = { content: [], structuredContent: {}, _meta: { chart: dive.chart } };

    it('draws the chart from the tool result', async () => {
        await sendResult(toolResult);

        const depth = page.frameLocator('iframe').locator('svg .depth');
        await depth.waitFor({ state: 'attached' });
        expect(await depth.count()).toBe(1);
        expect(errors).toEqual([]);
    });

    it('draws nothing for result without chart', async () => {
        await sendResult(toolResult);
        const chart = page.frameLocator('iframe').locator('svg');
        await chart.waitFor({ state: 'attached' });

        await sendResult({ content: [], structuredContent: {} });

        await chart.waitFor({ state: 'detached' });
        expect(errors).toEqual([]);
    });
});
