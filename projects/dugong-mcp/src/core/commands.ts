import { planDive } from './planDive';
import { planDiveInputSchema } from './planDiveInput';
import { serverVersion } from './version';

export interface CommandResult {
    /** 0 success, 1 invalid input, 2 invalid usage */
    exitCode: number;
    /** Text printed to the standard output */
    output: string;
}

const usage = `Usage: dugong <command> [--input <file>]
Version: ${serverVersion}
Reads the command input as JSON from the file or from the standard input and prints the result as JSON.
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
}

const inputOption = '--input';

/** Command is the first argument, which isn't the input option or its value, in any order */
export const parseArguments = (args: string[]): CommandLine => {
    const inputIndex = args.indexOf(inputOption);
    const inputFile = inputIndex >= 0 ? args[inputIndex + 1] : undefined;
    const command = args.find((arg, index) => index !== inputIndex && (inputIndex < 0 || index !== inputIndex + 1));
    return { command, inputFile };
};

const errorReason = (error: unknown): string => error instanceof Error ? error.message : String(error);

const planDiveCommand = (readInput: InputReader): CommandResult => {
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

    return { exitCode: 0, output: toJson(planDive(parsed.data)) };
};

/**
 * Runs the Skill command line command, without any access to the console or files.
 * The input is read only by commands, which need it.
 */
export const executeCommand = (command: string | undefined, readInput: InputReader): CommandResult => {
    switch (command) {
        case 'plan_dive':
            return planDiveCommand(readInput);
        default:
            return { exitCode: 2, output: usage };
    }
};
