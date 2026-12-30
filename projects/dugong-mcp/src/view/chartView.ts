import { App } from '@modelcontextprotocol/ext-apps';
import { ProfileChartData, profileChartSvg } from 'scuba-physics';
import { serverVersion } from '../core/version';

// MCP Apps view running in a sandboxed frame of the AI client, bundled into one script by the build

const render = (chart: ProfileChartData | undefined): void => {
    // the chart escapes all texts it contains
    document.body.innerHTML = chart ? profileChartSvg(chart) : '';
};

const app = new App({ name: 'dugong-profile-chart', version: serverVersion }, {});
app.ontoolresult = result => {
    const meta = result._meta as { chart?: ProfileChartData } | undefined;
    render(meta?.chart);
};
void app.connect();
