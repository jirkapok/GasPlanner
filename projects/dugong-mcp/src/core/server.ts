import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerChartView } from './chartViewResource';
import { registerPlanDive } from './planDiveTool';
import { serverName, serverVersion } from './version';

/**
 * Creates the Dugong MCP server with all its tools, independent of the transport
 * @param chartViewScript bundled script of the profile chart view, see src/view/chartView.ts
 */
export const createServer = (chartViewScript: string): McpServer => {
    const server = new McpServer({ name: serverName, version: serverVersion });
    registerPlanDive(server);
    registerChartView(server, chartViewScript);
    return server;
};
