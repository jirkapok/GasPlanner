/** Defines which part of the gas above rock bottom is usable for the dive */
export enum ReserveStrategy {
    /** All gas above rock bottom is usable */
    all = 1,
    /** Half out, half back. The profile already contains the way back, so reserve is the rock bottom */
    half = 2,
    /** Third out, third back, last third of gas above rock bottom is additional reserve */
    third = 3
}

export class ReserveRules {
    private static readonly known: number[] = [ReserveStrategy.all, ReserveStrategy.half, ReserveStrategy.third];

    /** Returns the strategy if it is known, otherwise all usable (e.g. missing or invalid stored value) */
    public static fit(strategy: number | undefined): ReserveStrategy {
        return strategy !== undefined && ReserveRules.known.includes(strategy) ? strategy : ReserveStrategy.all;
    }

    /**
     * Applies the reserve strategy on top of the rock bottom reserve.
     * @param strategy Reserve strategy, undefined means all usable
     * @param totalVolume Available gas in liters
     * @param rockBottomVolume Rock bottom reserve in liters (emergency ascent, at least minimal tank reserve)
     * @returns Reserve in liters, never lower than the rock bottom
     */
    public static apply(strategy: ReserveStrategy | undefined, totalVolume: number, rockBottomVolume: number): number {
        if (strategy === ReserveStrategy.third && totalVolume > rockBottomVolume) {
            return rockBottomVolume + (totalVolume - rockBottomVolume) / 3;
        }

        return rockBottomVolume;
    }
}
