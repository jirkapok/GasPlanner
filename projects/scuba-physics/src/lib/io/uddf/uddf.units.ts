import { Precision } from '../../common/precision';

export interface NormalizedFraction {
    fraction: number;
    wasPercent: boolean;
}

/** Conversions between Dugong units and UDDF SI units. */
export class UddfUnits {
    private static readonly pascalPerBar = 100000;
    private static readonly litersPerCubicMeter = 1000;
    private static readonly secondsPerMinute = 60;

    public static barToPascal(bar: number): number {
        return bar * UddfUnits.pascalPerBar;
    }

    public static pascalToBar(pascal: number): number {
        return pascal / UddfUnits.pascalPerBar;
    }

    public static litersToCubicMeters(liters: number): number {
        return liters / UddfUnits.litersPerCubicMeter;
    }

    public static cubicMetersToLiters(cubicMeters: number): number {
        return cubicMeters * UddfUnits.litersPerCubicMeter;
    }

    public static litersPerMinuteToCubicMetersPerSecond(litersPerMinute: number): number {
        return litersPerMinute / UddfUnits.litersPerCubicMeter / UddfUnits.secondsPerMinute;
    }

    public static cubicMetersPerSecondToLitersPerMinute(cubicMetersPerSecond: number): number {
        return cubicMetersPerSecond * UddfUnits.litersPerCubicMeter * UddfUnits.secondsPerMinute;
    }

    /** Values above 1 are considered percentage written by some exporters. */
    public static normalizeFraction(value: number): NormalizedFraction {
        if (value > 1) {
            return { fraction: value / 100, wasPercent: true };
        }

        return { fraction: value, wasPercent: false };
    }

    public static mixId(fO2: number, fHe: number): string {
        const o2 = Precision.round(fO2 * 100, 1);
        const he = Precision.round(fHe * 100, 1);
        return `mix-${o2}-${he}`;
    }
}
