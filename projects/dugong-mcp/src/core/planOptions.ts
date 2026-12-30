import { AirBreakOptions, CircuitType, CnsLimits, Options, ReserveStrategy, SafetyStop, Salinity } from 'scuba-physics';
import { PlanDiveInput } from './planDiveInput';

type InputOptions = NonNullable<PlanDiveInput['options']>;

const salinities: Record<NonNullable<InputOptions['salinity']>, Salinity> = {
    fresh: Salinity.fresh,
    brackish: Salinity.brackish,
    salt: Salinity.salt
};

const safetyStops: Record<NonNullable<InputOptions['safetyStop']>, SafetyStop> = {
    never: SafetyStop.never,
    auto: SafetyStop.auto,
    always: SafetyStop.always
};

const cnsLimits: Record<NonNullable<InputOptions['cnsLimits']>, CnsLimits> = {
    noaa: CnsLimits.noaa,
    revised2025: CnsLimits.revised2025
};

const reserveStrategies: Record<NonNullable<InputOptions['reserveStrategy']>, ReserveStrategy> = {
    all: ReserveStrategy.all,
    half: ReserveStrategy.half,
    third: ReserveStrategy.third
};

const circuits: Record<NonNullable<PlanDiveInput['rebreather']>['circuit'], CircuitType> = {
    pscr: CircuitType.pscr,
    mccr: CircuitType.mccr,
    eccr: CircuitType.eccr
};

/** The library value of the input name, fallback when not defined */
const mapped = <TKey extends string, TValue>(values: Record<TKey, TValue>, key: TKey | undefined, fallback: TValue): TValue =>
    key ? values[key] : fallback;

/** Input in %, options in range 0-1 */
const fraction = (percent: number | undefined, fallback: number): number => percent !== undefined ? percent / 100 : fallback;

const applyEnvironment = (options: Options, source: InputOptions): void => {
    options.salinity = mapped(salinities, source.salinity, options.salinity);
    options.altitude = source.altitude ?? options.altitude;
};

const applyGases = (options: Options, source: InputOptions): void => {
    options.gfLow = fraction(source.gfLow, options.gfLow);
    options.gfHigh = fraction(source.gfHigh, options.gfHigh);
    options.maxPpO2 = source.maxPpO2 ?? options.maxPpO2;
    options.maxDecoPpO2 = source.maxDecoPpO2 ?? options.maxDecoPpO2;
    options.maxEND = source.maxEND ?? options.maxEND;
    options.oxygenNarcotic = source.oxygenNarcotic ?? options.oxygenNarcotic;
    options.cnsLimits = mapped(cnsLimits, source.cnsLimits, options.cnsLimits);
    options.reserveStrategy = mapped(reserveStrategies, source.reserveStrategy, options.reserveStrategy);
};

const applySpeeds = (options: Options, source: InputOptions): void => {
    options.ascentSpeed50perc = source.ascentSpeed50perc ?? options.ascentSpeed50perc;
    options.ascentSpeed50percTo6m = source.ascentSpeed50percTo6m ?? options.ascentSpeed50percTo6m;
    options.ascentSpeed6m = source.ascentSpeed6m ?? options.ascentSpeed6m;
    options.descentSpeed = source.descentSpeed ?? options.descentSpeed;
};

const applyStops = (options: Options, source: InputOptions): void => {
    options.safetyStop = mapped(safetyStops, source.safetyStop, options.safetyStop);
    options.lastStopDepth = source.lastStopDepth ?? options.lastStopDepth;
    options.decoStopDistance = source.decoStopDistance ?? options.decoStopDistance;
    options.roundStopsToMinutes = source.roundStopsToMinutes ?? options.roundStopsToMinutes;
    options.gasSwitchDuration = source.gasSwitchDuration ?? options.gasSwitchDuration;
    options.problemSolvingDuration = source.problemSolvingDuration ?? options.problemSolvingDuration;
};

const applyAirBreaks = (target: AirBreakOptions, source: InputOptions['airBreaks']): void => {
    target.enabled = source?.enabled ?? target.enabled;
    target.oxygenDuration = source?.oxygenDuration ?? target.oxygenDuration;
    target.bottomGasDuration = source?.bottomGasDuration ?? target.bottomGasDuration;
};

/** The input fields are named as the library rebreather options, missing ones keep the defaults */
const applyRebreather = (options: Options, source: PlanDiveInput['rebreather']): void => {
    if (source) {
        const { circuit, ...values } = source;
        Object.assign(options.rebreather, values, { circuit: circuits[circuit] });
    }
};

/** Options of a new dive in the application (see OptionsService constructor) overridden by the input */
export const createOptions = (source: InputOptions = {}, rebreather?: PlanDiveInput['rebreather']): Options => {
    const options = new Options();
    options.salinity = Salinity.fresh;
    options.safetyStop = SafetyStop.auto;

    applyEnvironment(options, source);
    applyGases(options, source);
    applySpeeds(options, source);
    applyStops(options, source);
    applyAirBreaks(options.airBreaks, source.airBreaks);
    applyRebreather(options, rebreather);
    return options;
};
