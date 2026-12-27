import { OptionDefaults } from 'scuba-physics';

export class Gradients {
    constructor(
        public gfLow: number,
        public gfHigh: number
    ) {}
}

export class StandardGradients {
    public static readonly lowName = 'gradients.low';
    public static readonly mediumName = 'gradients.medium';
    public static readonly highName = 'gradients.high';

    private static readonly empty = new Gradients(1, 1);

    private static readonly gfMap = new Map([
        [
            StandardGradients.lowName,
            new Gradients(0.45, 0.95)
        ],
        [
            StandardGradients.mediumName,
            new Gradients(OptionDefaults.gfLow, OptionDefaults.gfHigh),
        ],
        [
            StandardGradients.highName,
            new Gradients(0.30, 0.75)
        ],
    ]);

    public static labelFor(gfLow: number, gfHigh: number): string {
        for (const [key, entry] of StandardGradients.gfMap) {
            if (entry.gfLow === gfLow && entry.gfHigh === gfHigh) {
                return key;
            }
        }

        return '';
    }

    public static get(label: string): Gradients {
        return StandardGradients.gfMap.get(label) || StandardGradients.empty;
    }
}
