import { registerAppTool } from '@modelcontextprotocol/ext-apps/server';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { chartViewUri } from './chartViewResource';
import { planDive } from './planDive';
import { planDiveInputSchema } from './planDiveInput';
import { summaryText } from './planDiveResult';
import { qrCodePng } from './qrCode';

export const planDiveToolName = 'plan_dive';

export const planDiveToolDescription = 'Plans a single level or multilevel open circuit or rebreather scuba dive ' +
    'with the Dugong Gas Planner ' +
    '(Bühlmann ZHL-16C with gradient factors): decompression stops, runtime, gas consumption and reserve per tank, ' +
    'oxygen toxicity (CNS, OTU), gas density and warnings. Metric units: meters, bars, liters, minutes, gas content in %. ' +
    'Defaults are the same as for a new dive in the application (fresh water, gradient factors 40/85, RMV 20 l/min). ' +
    'For a single depth use depth and bottomTime, for several depth levels use segments. ' +
    'When the user gives levels without travel times, ask the user for the travel times first. ' +
    'If they don\'t know or don\'t care, leave the travel out and tell which segments were added (added: true). ' +
    'The added travel is part of the duration of the following segment. ' +
    'For a rebreather (pSCR, mCCR, eCCR) set rebreather, ask the user for the gases and tanks, for mCCR and eCCR also the setpoints, ' +
    'and tell which settings were used. ' +
    'mCCR and eCCR need the diluent as tank 1 and oxygen as tank 2, other tanks are bailout gases, don\'t add them on your own. ' +
    'Show the bailoutProfileTable of a rebreather dive too. ' +
    'On mCCR and eCCR the emergency ascent is counted on the diluent and oxygen first: report hasReserve false of them, ' +
    'never derive bailout tank sizes from their reservePressure or call the bailout tanks enough because of it. ' +
    'Repetitive dives are not supported. ' +
    'Clients supporting MCP Apps show the user a chart of the dive profile with the call, others show none, ' +
    'so don\'t claim the user sees it. ' +
    'Show the shareUrl with every plan, it opens the dive in the application, and offer its QR code (returned as image). ' +
    'Without shareUrl tell why (shareUrlReasons). The link carries the dive, not the settings of the recipient\'s application, ' +
    'so reserve and warnings can differ there. ' +
    'Show the profileTable with every plan as it is, with all its columns. ' +
    'Always show the disclaimer to the user and never present the plan as authoritative.';

const segmentSchema = z.object({
    startDepth: z.number(), endDepth: z.number(), duration: z.number(), gas: z.string(), added: z.boolean()
});

const decoStopSchema = z.object({ depth: z.number(), duration: z.number(), gas: z.string() });

const tankResultSchema = z.object({
    index: z.number(),
    gas: z.string(),
    size: z.number(),
    startPressure: z.number(),
    endPressure: z.number(),
    reservePressure: z.number(),
    consumedVolume: z.number(),
    hasReserve: z.boolean(),
    role: z.enum(['diluent', 'oxygen', 'supply', 'bailout']).describe('use of the tank by the rebreather').optional()
});

const eventSchema = z.object({ type: z.string(), runtime: z.number(), depth: z.number(), message: z.string() });

/** Structure of PlanDiveResult, see planDiveResult.ts for the units */
const planDiveOutputSchema = z.object({
    shareUrl: z.string().describe('opens the dive in the application').optional(),
    shareUrlReasons: z.array(z.string()).describe('why there is no shareUrl'),
    segments: z.array(segmentSchema)
        .describe('planned profile, depths in m, duration in min, added is travel not described by the input'),
    noDecoDive: z.boolean(),
    noDecoLimit: z.number().nullable().describe('min, null when there is no practical limit (1000 min or more, shallow dives)'),
    runtime: z.number().describe('min'),
    timeToSurface: z.number().describe('min, emergency ascent'),
    maxDepth: z.number().describe('m'),
    averageDepth: z.number().describe('m'),
    decoStops: z.array(decoStopSchema).describe('depth in m, duration in min, incl. gas switches and the safety stop'),
    tanks: z.array(tankResultSchema).describe('pressures in bar, volume in l'),
    cns: z.number().describe('%'),
    otu: z.number(),
    maxDensity: z.object({ density: z.number(), depth: z.number(), gas: z.string() }).describe('g/l at depth in m'),
    events: z.array(eventSchema).describe('warnings and errors, runtime in min, depth in m'),
    errors: z.array(z.string()).describe('the plan is not calculated when not empty'),
    disclaimer: z.string().describe('always show it to the user'),
    profileTable: z.string().describe('markdown table of the dive profile, show it to the user as it is').optional(),
    circuit: z.enum(['pscr', 'mccr', 'eccr']).describe('rebreather, missing for open circuit').optional(),
    bailoutProfileTable: z.string()
        .describe('rebreathers only, markdown table of the dive till the problem and the open circuit ascent').optional()
});

const toBase64 = (data: Uint8Array): string => btoa(Array.from(data, b => String.fromCharCode(b)).join(''));

/** Image of the QR code of the link, empty without link or for a link too long for QR code */
const qrContent = (shareUrl: string | undefined): { type: 'image'; mimeType: string; data: string }[] => {
    const png = shareUrl ? qrCodePng(shareUrl) : undefined;
    return png ? [{ type: 'image', mimeType: 'image/png', data: toBase64(png) }] : [];
};

/** Registers the plan_dive tool, the input is validated by the server using the schema */
export const registerPlanDive = (server: McpServer): void => {
    registerAppTool(server, planDiveToolName, {
        title: 'Plan a scuba dive',
        description: planDiveToolDescription,
        inputSchema: planDiveInputSchema,
        outputSchema: planDiveOutputSchema,
        annotations: { readOnlyHint: true, openWorldHint: false },
        // clients supporting MCP Apps draw the profile chart of the result
        _meta: { ui: { resourceUri: chartViewUri } }
    }, (input) => {
        const result = planDive(input);
        // the view gets the chart data in _meta, which isn't passed to the AI and so costs no tokens
        const { chart, ...structuredContent } = result;
        return {
            content: [{ type: 'text', text: summaryText(result) }, ...qrContent(result.shareUrl)],
            structuredContent: structuredContent,
            _meta: { chart }
        };
    });
};
