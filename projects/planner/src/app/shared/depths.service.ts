import { Injectable, signal } from '@angular/core';
import { Level, TankBound } from './models';
import { Plan } from './plan.service';
import { UnitConversion } from './UnitConversion';
import { TanksService } from './tanks.service';
import { Streamed } from './streamed';
import { takeUntil } from 'rxjs';
import { OptionsService } from './options.service';
import {
    Tank, Segment, GasNames, Precision, GasToxicity, Time
} from 'scuba-physics';
import { DiveResults } from './diveresults';
import { ReloadDispatcher } from './reloadDispatcher';
import { DateFormats } from './formaters';

@Injectable()
export class DepthsService extends Streamed {
    /** in seconds */
    private static readonly extendDuration = Time.toSeconds(5);
    private _levels: Level[] = [];
    private readonly _version = signal(0);
    private plan = new Plan();

    constructor(
        private units: UnitConversion,
        private tanksService: TanksService,
        private dive: DiveResults,
        private optionsService: OptionsService,
        private dispatcher: ReloadDispatcher) {
        super();

        // this enforces to initialize the levels, needs to be called after subscribe to plan
        if(this.plan.maxDepth === 0) {
            let requiredDepth = this.units.defaults.stopsDistance * 10; // 30 m or 100 ft
            requiredDepth = this.units.toMeters(requiredDepth);
            const options = this.optionsService.getOptions();
            this.plan.setSimple(requiredDepth, 12,  this.firstTank, options);
        }

        this.dispatcher.tankRemoved$.pipe(takeUntil(this.unsubscribe$))
            .subscribe((removed: Tank) => this.tankRemoved(removed));

        this.updateLevels();
    }

    public get levels(): Level[] {
        this._version();
        return this._levels;
    }

    public get segments(): Segment[] {
        return this.trackedPlan.segments;
    }

    public get bestNitroxMix(): string {
        const o2 = this.toxicity.bestNitroxMix(this.trackedPlan.maxDepth) / 100;
        return GasNames.nameFor(o2);
    }

    public get plannedDepth(): number {
        return this.units.fromMeters(this.plannedDepthMeters);
    }

    public get plannedDepthMeters(): number {
        return this.trackedPlan.maxDepth;
    }

    /** in minutes */
    public get planDuration(): number {
        return this.trackedPlan.duration;
    }

    public get notEnoughTime(): boolean {
        return this.trackedPlan.notEnoughTime;
    }

    public get startAscentTime(): number {
        return this.trackedPlan.startAscentTime;
    }

    public get startAscentIndex(): number {
        return this.trackedPlan.startAscentIndex;
    }

    /** Custom rock bottom time in seconds since start of the dive, 0 = deepest point */
    public get rockBottomTime(): number {
        return this.trackedPlan.rockBottomTime;
    }

    /** Maximum custom rock bottom time (end of the user defined segments) in seconds */
    public get rockBottomMaxTime(): number {
        return this.trackedPlan.rockBottomMaxTime;
    }

    /** Custom rock bottom time as HH:MM, null for the default (deepest point) */
    public get rockBottomTimeText(): string | null {
        const custom = this.trackedPlan.rockBottomTime;
        return custom > 0 ? DateFormats.formatShortTime(custom) : null;
    }

    /** Time of the deepest point as HH:MM, used when no custom rock bottom time is defined */
    public get rockBottomPlaceholder(): string {
        return DateFormats.formatShortTime(this.trackedPlan.startAscentTime);
    }

    public get rockBottomTimeValid(): boolean {
        return this.trackedPlan.rockBottomTimeValid;
    }

    /** Start of the emergency ascent in seconds since start of the dive */
    public get rockBottomStart(): number {
        return this.trackedPlan.rockBottomStart;
    }

    /** Turn time is the half of the plan duration only for plan going down and staying there (two segments not ending at surface) */
    public get turnTimeApplicable(): boolean {
        const segments = this.segments;
        return segments.length === 2 && segments[1].endDepth > 0;
    }

    public get minimumSegments(): boolean {
        return this.trackedPlan.minimumSegments;
    }

    /** Read each time, plan is edited in place, the version tracks that */
    private get trackedPlan(): Plan {
        this._version();
        return this.plan;
    }

    private get firstTank(): Tank {
        return this.tanksService.firstTank.algorithmTank;
    }

    /** Read from the options each time to track their changes */
    private get toxicity(): GasToxicity {
        return this.optionsService.toxicity;
    }

    /** in meters */
    private get extendDepthMeters(): number {
        return this.units.toMeters(this.units.defaults.extendDepth);
    }

    public set plannedDepth(newValue: number) {
        const depth = this.units.toMeters(newValue);
        this.assignDepth(depth);
        this.levelChanged();
    }

    public set planDuration(newValue: number) {
        this.plan.assignDuration(newValue, this.firstTank, this.optionsService.getOptions());
        this.updateLevels();
        this.apply();
    }

    public set rockBottomTime(newValue: number) {
        this.plan.rockBottomTime = newValue;
        this.apply();
    }

    /** @param text time as HH:MM, empty or not parsable text returns the default (deepest point) */
    public setRockBottomTimeText(text: string | null): void {
        this.rockBottomTime = DateFormats.parseToShortTime(text) ?? 0;
    }

    public resetRockBottomTime(): void {
        this.rockBottomTime = 0;
    }

    public addSegment(): void {
        this.addSegmentToPlan();
        this.updateLevels();
        this.levelChanged();
    }

    public removeSegment(level: Level): void {
        this.plan.removeSegment(level.segment);
        this.updateLevels();
        this.levelChanged();
    }

    public applyMaxDuration(): void {
        this.planDuration = this.dive.maxTime;
    }

    public applyNdlDuration(): void {
        this.planDuration = this.dive.noDecoTime;
    }

    public applyMaxDepth(): void {
        let maxDepth = this.toxicity.maxDepth(this.firstTank);
        let maxUnit = this.units.fromMeters(maxDepth);
        maxUnit = Precision.floor(maxUnit, 1);
        maxDepth = this.units.toMeters(maxUnit);
        this.assignDepth(maxDepth);
        this.levelChanged();
    }

    /** Adds 5 m (15 ft) to the deepest segment */
    public extendDeepestDepth(): void {
        this.extendDeepest(this.extendDepthMeters, 0);
    }

    /** Adds 5 minutes to the deepest segment */
    public extendDeepestDuration(): void {
        this.extendDeepest(0, DepthsService.extendDuration);
    }

    /** Adds 5 m (15 ft) and 5 minutes to the deepest segment */
    public extendDeepestDepthAndDuration(): void {
        this.extendDeepest(this.extendDepthMeters, DepthsService.extendDuration);
    }

    public levelChanged(): void {
        this.plan.fixDepths();
        this.apply();
    }

    public assignTank(level: Level, tank: TankBound): void {
        level.tank = tank;
        this.apply();
    }

    /**
     * @param other segments to load
     * @param rockBottomTime custom rock bottom time in seconds, 0 = deepest point
     */
    public loadFrom(other: Segment[], rockBottomTime = 0): void {
        this.plan.loadFrom(other);
        // prevent invalid values from url or storage
        this.plan.rockBottomTime = Number.isFinite(rockBottomTime) && rockBottomTime > 0 ? rockBottomTime : 0;
        this.depthsReloaded();
    }

    /** does not send any vent since it needs to be handled for all dives at once */
    public setSimple(): void {
        this.plan.rockBottomTime = 0;
        this.plan.setSimple(this.plan.maxDepth, this.plan.duration, this.firstTank, this.optionsService.getOptions());
        this.updateLevels();
    }

    public fixDepths(): void {
        this.plan.fixDepths();
        this.changed();
    }

    private assignDepth(newDepth: number): void {
        const options = this.optionsService.getOptions();
        this.plan.assignDepth(newDepth, this.firstTank, options);
        this.updateLevels();
    }

    private extendDeepest(depthDelta: number, durationDelta: number): void {
        this.plan.extendDeepest(depthDelta, durationDelta);
        this.depthsReloaded();
    }

    private addSegmentToPlan(): void {
        const segments = this.plan.segments;
        const lastUsedTank = segments[segments.length - 1].tank;
        const tank = lastUsedTank as Tank;
        this.plan.addSegment(tank);
    }

    private apply(): void {
        this.changed();
        this.dispatcher.sendDepthChanged();
    }

    private tankRemoved(removed: Tank): void {
        this.changed();
        this.plan.resetSegments(removed, this.firstTank);
        this.dispatcher.sendDepthChanged();
    }

    private updateLevels(): void {
        const segments: Segment[] = this.plan.segments;
        const converted: Level[] = [];
        segments.forEach(segment => {
            const tank = segment.tank as Tank;
            const boundTank = this.tanksService.firstBy(tank) as TankBound;
            const level = new Level(this.units, segment, boundTank);
            converted.push(level);
        });

        this._levels = converted;
        this.changed();
    }

    private changed(): void {
        this._version.update(v => v + 1);
    }

    private depthsReloaded(): void {
        this.updateLevels();
        this.dispatcher.sendDepthsReloaded(this);
    }
}
