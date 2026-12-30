/** Linear axis of a chart from 0 to max, placed between two pixel positions */
export class ChartAxis {
    constructor(
        public readonly max: number,
        public readonly step: number,
        private readonly from: number,
        private readonly to: number) {
    }

    /** Values of the ticks from 0 up to max */
    public get ticks(): number[] {
        const count = Math.floor(this.max / this.step) + 1;
        return Array.from({ length: count }, (_, index) => index * this.step);
    }

    /** The smallest of the steps, which doesn't need more intervals than the limit */
    public static selectStep(max: number, steps: number[], maxIntervals: number): number {
        return steps.find(step => max / step <= maxIntervals) ?? steps[steps.length - 1];
    }

    public position(value: number): number {
        const position = this.from + value / this.max * (this.to - this.from);
        return Math.round(position * 100) / 100;
    }
}
