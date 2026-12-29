import { readFileSync, writeFileSync } from 'node:fs';
import { executeCommand, parseArguments } from './core/commands';

// Entry point of the Skill command line, no logic here, see executeCommand

const commandLine = parseArguments(process.argv.slice(2));

const readInput = (): string => {
    if (commandLine.inputFile !== undefined) {
        return readFileSync(commandLine.inputFile, 'utf8');
    }

    return process.stdin.isTTY ? '' : readFileSync(0, 'utf8');
};

const { qrFile } = commandLine;
const qr = qrFile === undefined ? undefined : { file: qrFile, write: (data: Uint8Array) => writeFileSync(qrFile, data) };

const result = executeCommand(commandLine.command, readInput, qr);
process.stdout.write(result.output);
process.exitCode = result.exitCode;
