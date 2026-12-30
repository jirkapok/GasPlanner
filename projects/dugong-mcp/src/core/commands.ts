import { ProfileChartData, profileChartSvg } from 'scuba-physics';
import { planDive } from './planDive';
import { PlanDiveInput, planDiveInputSchema } from './planDiveInput';
import { qrCodePng } from './qrCode';
import { serverVersion } from './version';

export interface CommandResult {
    /** 0 success, 1 invalid input, 2 invalid usage */
    exitCode: number;
    /** Text printed to the standard output */
    output: string;
}

const usage = `Usage: dugong <command> [--input <file>] [--qr <file>] [--chart <file>]
Version: ${serverVersion}
Reads the command input as JSON from the file or from the standard input and prints the result as JSON.
With --qr, the QR code of the link to the planned dive is written to the file as PNG image.
With --chart, the chart of the planned dive profile is written to the file as SVG image.
Commands:
  plan_dive  Plans an open circuit or rebreather dive, see SKILL.md for the input and output.
`;

const toJson = (value: unknown): string => JSON.stringify(value, null, 2) + '\n';

const invalidInput = (errors: string[]): CommandResult => ({ exitCode: 1, output: toJson({ errors }) });

/** Reads the command input, throws, if the input can't be read */
export type InputReader = () => string;

export interface CommandLine {
    command?: string;
    inputFile?: string;
    qrFile?: string;
    chartFile?: string;
}

/** Where to write an image of the planned dive */
export interface FileOutput {
    file: string;
    write: (data: Uint8Array | string) => void;
}

/** Images of the planned dive to write, none by default */
export interface FileOutputs {
    qr?: FileOutput;
    chart?: FileOutput;
}

const inputOption = '--input';
const qrOption = '--qr';
const chartOption = '--chart';

/** Command is the first argument, which isn't an option or its value, in any order */
export const parseArguments = (args: string[]): CommandLine => {
    const optionIndexes = [inputOption, qrOption, chartOption].map(option => args.indexOf(option));
    const [inputFile, qrFile, chartFile] = optionIndexes.map(index => index >= 0 ? args[index + 1] : undefined);
    const used = optionIndexes.filter(index => index >= 0).flatMap(index => [index, index + 1]);
    const command = args.find((_, index) => !used.includes(index));
    return { command, inputFile, qrFile, chartFile };
};

const errorReason = (error: unknown): string => error instanceof Error ? error.message : String(error);

/** Writes the file, returns the reason, when it isn't possible */
const tryWrite = (output: FileOutput, data: Uint8Array | string): string | undefined => {
    try {
        output.write(data);
        return undefined;
    } catch (error) {
        return errorReason(error);
    }
};

/** Result fields describing the written QR code, empty, when there is nothing to write */
const writeQrCode = (shareUrl: string | undefined, qr: FileOutput | undefined): { qrCodeFile?: string; qrCodeError?: string } => {
    const png = shareUrl && qr ? qrCodePng(shareUrl) : undefined;

    if (!qr || !png) {
        return {};
    }

    const reason = tryWrite(qr, png);
    return reason === undefined ? { qrCodeFile: qr.file } : { qrCodeError: `QR code can't be written: ${reason}` };
};

/** Result fields describing the written chart, empty, when there is nothing to write */
const writeChart = (data: ProfileChartData | undefined, chart: FileOutput | undefined): { chartFile?: string; chartError?: string } => {
    if (!chart || !data) {
        return {};
    }

    const svg = profileChartSvg(data);
    const reason = tryWrite(chart, svg);
    return reason === undefined ? { chartFile: chart.file } : { chartError: `Chart can't be written: ${reason}` };
};

const plannedDive = (input: PlanDiveInput, outputs: FileOutputs): CommandResult => {
    // the chart data are only for drawing, printing them would cost the AI tokens
    const { chart, ...result } = planDive(input);
    const qrCode = writeQrCode(result.shareUrl, outputs.qr);
    const chartFile = writeChart(chart, outputs.chart);
    return { exitCode: 0, output: toJson({ ...result, ...qrCode, ...chartFile }) };
};

const planDiveCommand = (readInput: InputReader, outputs: FileOutputs): CommandResult => {
    let input: string;
    try {
        input = readInput();
    } catch (error) {
        return invalidInput([`Input can't be read: ${errorReason(error)}`]);
    }

    let json: unknown;
    try {
        json = JSON.parse(input);
    } catch (error) {
        return invalidInput([`Input is not valid JSON: ${errorReason(error)}`]);
    }

    const parsed = planDiveInputSchema.safeParse(json);
    if (!parsed.success) {
        // issues of the whole input object (e.g. unknown keys) have empty path
        return invalidInput(parsed.error.issues.map(i => `${i.path.length > 0 ? i.path.join('.') : 'input'}: ${i.message}`));
    }

    return plannedDive(parsed.data, outputs);
};

/**
 * Runs the Skill command line command, without any access to the console or files.
 * The input is read only by commands, which need it.
 */
export const executeCommand = (command: string | undefined, readInput: InputReader, outputs: FileOutputs = {}): CommandResult => {
    switch (command) {
        case 'plan_dive':
            return planDiveCommand(readInput, outputs);
        default:
            return { exitCode: 2, output: usage };
    }
};
