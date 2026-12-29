import exampleInput from '../../skill/examples/air-30m.json';
import { executeCommand, parseArguments } from './commands';
import { planDive } from './planDive';
import { planDiveInputSchema } from './planDiveInput';

describe('Skill commands', () => {
    it('prints usage for missing command', () => {
        const result = executeCommand(undefined, () => '');
        expect(result.exitCode).toBe(2);
        expect(result.output).toMatch(/^Usage: dugong <command>/);
    });

    it('prints usage for unknown command', () => {
        const result = executeCommand('unknown', () => '');
        expect(result.exitCode).toBe(2);
        expect(result.output).toMatch(/^Usage: dugong <command>/);
    });

    // reading of standard input never ends, if the caller doesn't close it
    it('prints usage without reading the input', () => {
        const readInput = vi.fn(() => '');
        const result = executeCommand(undefined, readInput);
        expect(result.exitCode).toBe(2);
        expect(readInput).not.toHaveBeenCalled();
    });
});

describe('Command line arguments', () => {
    it('reads command and input file', () => {
        expect(parseArguments(['plan_dive', '--input', 'dive.json'])).toEqual({ command: 'plan_dive', inputFile: 'dive.json' });
    });

    it('reads command after input file', () => {
        expect(parseArguments(['--input', 'dive.json', 'plan_dive'])).toEqual({ command: 'plan_dive', inputFile: 'dive.json' });
    });

    it('reads command without input file', () => {
        expect(parseArguments(['plan_dive'])).toEqual({ command: 'plan_dive', inputFile: undefined });
    });

    it('reads the qr file argument', () => {
        expect(parseArguments(['plan_dive', '--qr', 'q.png', '--input', 'd.json']))
            .toEqual({ command: 'plan_dive', inputFile: 'd.json', qrFile: 'q.png' });
    });

    it('reads command after the qr file', () => {
        expect(parseArguments(['--qr', 'q.png', 'plan_dive'])).toEqual({ command: 'plan_dive', qrFile: 'q.png' });
    });

    it('reads no arguments', () => {
        expect(parseArguments([])).toEqual({ command: undefined, inputFile: undefined });
    });
});

describe('plan_dive command', () => {
    it('prints error for input which can\'t be read', () => {
        const result = executeCommand('plan_dive', () => {
            throw new Error('ENOENT: no such file or directory, open \'dive.json\'');
        });
        expect(result.exitCode).toBe(1);
        expect(JSON.parse(result.output)).toEqual({
            errors: ['Input can\'t be read: ENOENT: no such file or directory, open \'dive.json\'']
        });
    });

    const air18m20min = { depth: 18, bottomTime: 20, tanks: [{ size: 15, startPressure: 200, o2: 21 }] };

    it('plans dive from json input', () => {
        const result = executeCommand('plan_dive', () => JSON.stringify(air18m20min));
        expect(result.exitCode).toBe(0);
        expect(JSON.parse(result.output)).toEqual(planDive(air18m20min));
    });

    it('prints shallow dive without decompression limit as null', () => {
        const shallow = { depth: 5, bottomTime: 60, tanks: [{ size: 15, startPressure: 200, o2: 21 }] };
        const result = executeCommand('plan_dive', () => JSON.stringify(shallow));
        expect(result.exitCode).toBe(0);
        expect((JSON.parse(result.output) as { noDecoLimit: number | null }).noDecoLimit).toBeNull();
    });

    it('prints validation errors', () => {
        const result = executeCommand('plan_dive', () => JSON.stringify({ ...air18m20min, depth: 0 }));
        expect(result.exitCode).toBe(1);
        expect((JSON.parse(result.output) as { errors: string[] }).errors[0]).toMatch(/^depth: /);
    });

    it('names the input in errors of the whole input', () => {
        const result = executeCommand('plan_dive', () => JSON.stringify({ ...air18m20min, gf: 30 }));
        expect(result.exitCode).toBe(1);
        expect((JSON.parse(result.output) as { errors: string[] }).errors[0]).toMatch(/^input: .*gf/);
    });

    it('prints error for invalid json', () => {
        const result = executeCommand('plan_dive', () => '{');
        expect(result.exitCode).toBe(1);
        expect((JSON.parse(result.output) as { errors: string[] }).errors.length).toBe(1);
    });

    it('example input is valid', () => {
        expect(planDiveInputSchema.safeParse(exampleInput).success).toBe(true);
    });

    it('writes the QR code', () => {
        const write = vi.fn();
        const result = executeCommand('plan_dive', () => JSON.stringify(air18m20min), { file: 'q.png', write });
        expect(write).toHaveBeenCalledOnce();
        expect(JSON.parse(result.output)).toEqual({ ...planDive(air18m20min), qrCodeFile: 'q.png' });
    });

    it('reports a QR code which can\'t be written', () => {
        const write = (): void => {
            throw new Error('EACCES');
        };
        const result = executeCommand('plan_dive', () => JSON.stringify(air18m20min), { file: 'q.png', write });
        expect(result.exitCode).toBe(0);
        expect((JSON.parse(result.output) as { qrCodeError: string }).qrCodeError).toContain('EACCES');
    });

    it('writes no QR code without link', () => {
        const write = vi.fn();
        const input = { ...air18m20min, diver: { rmv: 61 } };
        const result = executeCommand('plan_dive', () => JSON.stringify(input), { file: 'q.png', write });
        expect(write).not.toHaveBeenCalled();
        expect(JSON.parse(result.output)).toEqual(planDive(input));
    });

    it('usage lists the plan_dive command', () => {
        expect(executeCommand(undefined, () => '').output).toContain('plan_dive');
    });
});
