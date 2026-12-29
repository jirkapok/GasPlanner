import { planDive } from './planDive';
import { planDiveInputSchema } from './planDiveInput';
import { qrCodePng } from './qrCode';
import { serverVersion } from './version';

export interface CommandResult {
    /** 0 success, 1 invalid input, 2 invalid usage */
    exitCode: number;
    /** Text printed to the standard output */
    output: string;
}

const usage = `Usage: dugong <command> [--input <file>] [--qr <file>]
Version: ${serverVersion}
Reads the command input as JSON from the file or from the standard input and prints the result as JSON.
With --qr, the QR code of the link to the planned dive is written to the file as PNG image.
Commands:
  plan_dive  Plans a single level open circuit dive, see SKILL.md for the input and output.
`;

const toJson = (value: unknown): string => JSON.stringify(value, null, 2) + '\n';

const invalidInput = (errors: string[]): CommandResult => ({ exitCode: 1, output: toJson({ errors }) });

/** Reads the command input, throws, if the input can't be read */
export type InputReader = () => string;

export interface CommandLine {
    command?: string;
    inputFile?: string;
    qrFile?: string;
}

/** Where to write the QR code of the link */
export interface QrOutput {
    file: string;
    write: (data: Uint8Array) => void;
}

const inputOption = '--input';
const qrOption = '--qr';

/** Command is the first argument, which isn't an option or its value, in any order */
export const parseArguments = (args: string[]): CommandLine => {
    const optionIndexes = [inputOption, qrOption].map(option => args.indexOf(option));
    const [inputFile, qrFile] = optionIndexes.map(index => index >= 0 ? args[index + 1] : undefined);
    const used = optionIndexes.filter(index => index >= 0).flatMap(index => [index, index + 1]);
    const command = args.find((_, index) => !used.includes(index));
    return { command, inputFile, qrFile };
};

const errorReason = (error: unknown): string => error instanceof Error ? error.message : String(error);

/** Result fields describing the written QR code, empty, when there is nothing to write */
const writeQrCode = (shareUrl: string | undefined, qr: QrOutput | undefined): { qrCodeFile?: string; qrCodeError?: string } => {
    const png = shareUrl && qr ? qrCodePng(shareUrl) : undefined;

    if (!qr || !png) {
        return {};
    }

    try {
        qr.write(png);
        return { qrCodeFile: qr.file };
    } catch (error) {
        return { qrCodeError: `QR code can't be written: ${errorReason(error)}` };
    }
};

const planDiveCommand = (readInput: InputReader, qr?: QrOutput): CommandResult => {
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

    const result = planDive(parsed.data);
    return { exitCode: 0, output: toJson({ ...result, ...writeQrCode(result.shareUrl, qr) }) };
};

/**
 * Runs the Skill command line command, without any access to the console or files.
 * The input is read only by commands, which need it.
 */
export const executeCommand = (command: string | undefined, readInput: InputReader, qr?: QrOutput): CommandResult => {
    switch (command) {
        case 'plan_dive':
            return planDiveCommand(readInput, qr);
        default:
            return { exitCode: 2, output: usage };
    }
};
