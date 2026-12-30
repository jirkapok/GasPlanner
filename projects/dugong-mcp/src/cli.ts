import { readFileSync, writeFileSync } from 'node:fs';
import { executeCommand, FileOutput, parseArguments } from './core/commands';

// Entry point of the Skill command line, no logic here, see executeCommand

const commandLine = parseArguments(process.argv.slice(2));

const readInput = (): string => {
    if (commandLine.inputFile !== undefined) {
        return readFileSync(commandLine.inputFile, 'utf8');
    }

    return process.stdin.isTTY ? '' : readFileSync(0, 'utf8');
};

const fileOutput = (file: string | undefined): FileOutput | undefined =>
    file === undefined ? undefined : { file, write: data => writeFileSync(file, data) };

const qr = fileOutput(commandLine.qrFile);
const chart = fileOutput(commandLine.chartFile);
const result = executeCommand(commandLine.command, readInput, { qr, chart });
process.stdout.write(result.output);
process.exitCode = result.exitCode;
