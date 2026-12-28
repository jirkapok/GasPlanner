import {
    AppPreferencesDto, DiverDto, GasDto,
    OptionsDto, RebreatherDto, SegmentDto, TankDto, DiveDto
} from './serialization.model';
import _ from 'lodash';
import {
    CircuitType, CnsLimits, Precision, ReserveRules, RebreatherDefaults, RebreatherTanks, SafetyStop, Salinity, Time, Units
} from 'scuba-physics';
import { RangeConstants, UnitConversion } from './UnitConversion';

export class PlanValidation {
    /** Only circuits, which the planner is able to calculate */
    private static readonly supportedCircuits: CircuitType[] = [CircuitType.oc, CircuitType.pscr, CircuitType.mccr, CircuitType.eccr];
    private ranges: RangeConstants;
    private units: Units;
    private durationRange: [number, number];

    constructor(targetImperialUnits: boolean) {
        this.ranges = this.createUnits(targetImperialUnits);
        this.units = this.ranges.units;

        // duration ranges are both the same for both units.
        const maxDuration  = Time.toSeconds(this.ranges.duration[1]);
        // min only 1 second, since simple profiles may have auto calculated descent shorter than one minute
        // but this is not valid for complex dives, needs to be fixed during deserialization
        this.durationRange = [Time.oneSecond, maxDuration];
    }

    public validate(appDto: AppPreferencesDto): boolean {
        if(appDto.dives.length === 0) {
            return false;
        }

        const isComplex = appDto.options.isComplex;
        const imperialUnits = appDto.options.imperialUnits;
        const result = appDto.dives.every(p => this.isValidPlan(p, isComplex, imperialUnits));
        const complexValid = this.complexModeValid(appDto);
        return result && complexValid;
    }

    private createUnits(imperialUnits: boolean): RangeConstants {
        // values stored in metric doesn't have to fit to imperial ranges when saving imperial
        if(imperialUnits) {
            return UnitConversion.createImperial();
        }

        return UnitConversion.createMetricRanges();
    }

    private isValidPlan(plan: DiveDto, isComplex: boolean, imperialUnits: boolean): boolean {
        const maxTankId = plan.tanks.length;
        const contentRanges = this.selectContentRanges(isComplex);
        const tanksValid = this.allTanksValid(imperialUnits, plan.tanks, maxTankId, contentRanges);
        const segmentsValid = this.allSegmentsValid(plan.plan, maxTankId, contentRanges);
        const optionsValid = this.optionsValid(plan.options);
        const diverValid = this.diverValid(plan.diver);
        const rebreatherTanksValid = this.rebreatherTanksValid(plan);
        const rockBottomValid = this.rockBottomTimeValid(plan);
        return tanksValid && segmentsValid && optionsValid && diverValid && rebreatherTanksValid && rockBottomValid;
    }

    /** Missing time means the deepest point, custom one needs to be within the dive */
    private rockBottomTimeValid(plan: DiveDto): boolean {
        const rockBottomTime = plan.rockBottomTime;
        if (rockBottomTime === undefined) {
            return true;
        }

        const duration = _(plan.plan).sumBy(s => s.duration);
        return Number.isFinite(rockBottomTime) && rockBottomTime >= 0 && rockBottomTime <= duration;
    }

    private selectContentRanges(isComplex: boolean): [[number, number], [number, number]] {
        if(isComplex) {
            return [this.ranges.trimixOxygen, this.ranges.tankHe];
        }

        return [this.ranges.nitroxOxygen, [0,0]];
    }

    private allTanksValid(imperialUnits: boolean, tanks: TankDto[], maxTankId: number,
        contentRanges: [[number, number], [number, number]]): boolean {
        const hasTanks = tanks.length > 0;
        const allValid = _(tanks).every(t => this.isValidTank(imperialUnits, t, maxTankId, contentRanges));
        const uniqueIds = _(tanks).map(t=> t.id).uniq();
        const countValid = uniqueIds.size() === tanks.length;
        return hasTanks && allValid && countValid;
    }

    private isValidTank(imperialUnits: boolean, tank: TankDto, maxId: number,
        contentRanges: [[number, number], [number, number]]): boolean {
        // the rest will be recalculated
        const idValid = this.isInRange(tank.id, [1, maxId]);
        const sizeValid = this.isTankSizeValid(tank);
        const pressureValid = this.isPressureInRange(tank.startPressure, this.ranges.tankPressure);
        const workPressureValid = this.workingPressureValid(imperialUnits, tank);
        const gasValid = this.isValidGas(tank.gas, contentRanges);
        return idValid && sizeValid && pressureValid && gasValid && workPressureValid;
    }

    private workingPressureValid(imperialUnits: boolean, tank: TankDto): boolean {
        if(imperialUnits) {
            return this.isPressureInRange(tank.workPressure, this.ranges.tankPressure);
        }

        return tank.workPressure === 0;
    }

    private isValidGas(gas: GasDto, contentRanges: [[number, number], [number, number]]): boolean {
        // because air is out of range
        const isAir = gas.fO2 === 0.209 && gas.fHe === 0;
        // because range is in percent
        const o2Valid = this.isInRange(gas.fO2 * 100, contentRanges[0]);
        const heValid = this.isInRange(gas.fHe * 100, contentRanges[1]);
        const contentValid = ((gas.fO2 + gas.fHe) <= 1);
        return isAir || (o2Valid && heValid && contentValid);
    }

    private allSegmentsValid(segments: SegmentDto[], maxTankId: number,
        contentRanges: [[number, number], [number, number]]): boolean {
        return segments.length > 0 &&
            _(segments).every(s => this.isValidSegment(s, maxTankId, contentRanges));
    }

    private isValidSegment(segment: SegmentDto, maxTankId: number, contentRanges: [[number, number], [number, number]]): boolean {
        // it is a plan, so all segments need to have tankId
        const tankValid = this.isInRange(segment.tankId, [1, maxTankId]);
        // cant use range, since the values may end at surface
        const depthRange: [number, number] = [0, this.ranges.depth[1]];
        const startValid = this.isLengthInRange(segment.startDepth, depthRange);
        const endValid = this.isLengthInRange(segment.endDepth, depthRange);
        const durationValid = this.isInRange(segment.duration, this.durationRange);
        const gasValid = this.isValidGas(segment.gas, contentRanges);
        return tankValid && startValid && endValid && durationValid && gasValid;
    }

    private optionsValid(options: OptionsDto): boolean {
        // we don't check boolean values, since they are imported correctly
        return this.isLengthInRange(options.altitude, this.ranges.altitude) &&
        this.isLengthInRange(options.ascentSpeed50perc, this.ranges.speed) &&
        this.isLengthInRange(options.ascentSpeed50percTo6m, this.ranges.speed) &&
        this.isLengthInRange(options.ascentSpeed6m, this.ranges.speed) &&
        this.isLengthInRange(options.descentSpeed, this.ranges.speed) &&
        this.isInRange(options.gasSwitchDuration, [1, 10]) &&
        this.isInRange(options.gfHigh, [0.1, 1]) &&
        this.isInRange(options.gfLow, [0.1, 1]) &&
        this.isLengthInRange(options.maxEND, this.ranges.narcoticDepth) &&
        this.isInRange(options.maxPpO2, this.ranges.ppO2) &&
        this.isInRange(options.maxDecoPpO2, this.ranges.ppO2) &&
        this.isInRange(options.problemSolvingDuration, [1, 100]) &&
        options.safetyStop in SafetyStop &&
        options.salinity in Salinity &&
        (options.cnsLimits === undefined || options.cnsLimits in CnsLimits) &&
        (options.reserveStrategy === undefined || options.reserveStrategy === ReserveRules.fit(options.reserveStrategy)) &&
        this.rebreatherValid(options.rebreather);
    }

    /** Missing rebreather means open circuit */
    private rebreatherValid(rebreather: RebreatherDto | undefined): boolean {
        if (!rebreather) {
            return true;
        }

        const metabolicO2 = this.units.fromLiter(rebreather.metabolicO2);
        return PlanValidation.supportedCircuits.includes(rebreather.circuit) &&
            this.isInRange(rebreather.injectionRatio, this.ranges.injectionRatio) &&
            this.isInRange(metabolicO2, this.ranges.metabolicO2) &&
            this.isOptionalInRange(rebreather.setpoint, this.ranges.setpoint) &&
            this.isOptionalVolumeInRange(rebreather.o2Flow, this.ranges.o2Flow) &&
            this.isOptionalVolumeInRange(rebreather.loopVolume, this.ranges.loopVolume) &&
            this.eccrSetpointsValid(rebreather);
    }

    private eccrSetpointsValid(rebreather: RebreatherDto): boolean {
        const descent = rebreather.descentSetpoint ?? RebreatherDefaults.descentSetpoint;
        const bottom = rebreather.bottomSetpoint ?? RebreatherDefaults.bottomSetpoint;
        const descentNotAboveBottom = rebreather.circuit !== CircuitType.eccr || descent <= bottom;
        const switchDepth = rebreather.setpointSwitchDepth;
        const switchDepthValid = switchDepth === undefined || this.isLengthInRange(switchDepth, this.ranges.setpointSwitchDepth);

        return this.isOptionalInRange(rebreather.descentSetpoint, this.ranges.setpoint) &&
            this.isOptionalInRange(rebreather.bottomSetpoint, this.ranges.setpoint) &&
            this.isOptionalInRange(rebreather.decoSetpoint, this.ranges.setpoint) &&
            switchDepthValid && descentNotAboveBottom;
    }

    /** missing values (older data) are replaced by defaults */
    private isOptionalInRange(value: number | undefined, range: [number, number]): boolean {
        return value === undefined || this.isInRange(value, range);
    }

    /** volume in liters, range in current units */
    private isOptionalVolumeInRange(liters: number | undefined, range: [number, number]): boolean {
        return liters === undefined || this.isInRange(this.units.fromLiter(liters), range);
    }

    /** Closed circuit rebreathers (mCCR, eCCR) need the diluent and oxygen as the second tank */
    private rebreatherTanksValid(plan: DiveDto): boolean {
        const circuit = plan.options.rebreather?.circuit;
        if (circuit !== CircuitType.mccr && circuit !== CircuitType.eccr) {
            return true;
        }

        const oxygen = plan.tanks[RebreatherTanks.oxygenIndex];
        return !!oxygen && oxygen.gas.fO2 === 1 && oxygen.gas.fHe === 0;
    }

    private diverValid(diver: DiverDto): boolean {
        return this.isRmvValid(diver.rmv) && this.isRmvValid(diver.stressRmv);
    }

    private complexModeValid(app: AppPreferencesDto): boolean {
        return app.options.isComplex || this.allDivesSimple(app.dives);
    }

    private allDivesSimple(dives: DiveDto[]): boolean {
        return _(dives).every(d => d.plan.length === 2 && d.tanks.length === 1 && this.isOpenCircuit(d.options));
    }

    /** rebreathers are available only in complex view */
    private isOpenCircuit(options: OptionsDto): boolean {
        return !options.rebreather || options.rebreather.circuit === CircuitType.oc;
    }

    private isRmvValid(rmvLiters: number): boolean {
        const rmv = this.units.fromLiter(rmvLiters);
        return this.isInRange(rmv, this.ranges.diverRmv);
    }

    private isTankSizeValid(tank: TankDto): boolean {
        const size = this.units.fromTankLiters(tank.size, tank.workPressure);
        return this.isInRange(size, this.ranges.tankSize);
    }

    private isPressureInRange(meters: number, range: [number, number]): boolean {
        const value = this.units.fromBar(meters);
        return this.isInRange(value, range);
    }

    private isLengthInRange(meters: number, range: [number, number]): boolean {
        const value = this.units.fromMeters(meters);
        return this.isInRange(value, range);
    }

    private isInRange(value: number, range: [number, number], ): boolean {
        // to prevent calculation precision issues, rmv needs at least 4 decimals
        const rounded = Precision.round(value, 6);
        return range[0] <= rounded && rounded <= range[1];
    }
}
