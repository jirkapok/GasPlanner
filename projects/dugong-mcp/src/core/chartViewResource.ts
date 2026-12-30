import { registerAppResource, RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

export const chartViewUri = 'ui://dugong/profile-chart.html';

/** Self contained page of the MCP Apps view, the script draws the chart from the tool result */
export const chartViewHtml = (script: string): string => {
    // the closing tag inside of a script text would end the element
    const escaped = script.replace(/<\/(script)/gi, '<\\/$1');
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Dive profile</title>' +
        '<style>body { margin: 0; } svg { display: block; max-width: 100%; height: auto; }</style></head>' +
        `<body><script>${escaped}</script></body></html>`;
};

export const registerChartView = (server: McpServer, script: string): void => {
    registerAppResource(server, 'Dive profile chart', chartViewUri, {
        description: 'Chart of the planned dive profile',
        mimeType: RESOURCE_MIME_TYPE
    }, () => {
        const text = chartViewHtml(script);
        return { contents: [{ uri: chartViewUri, mimeType: RESOURCE_MIME_TYPE, text }] };
    });
};
