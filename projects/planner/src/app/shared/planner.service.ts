import { Injectable } from '@angular/core';
import { takeUntil } from 'rxjs';
import { WayPointsService } from './waypoints.service';
import { WorkersFactoryCommon } from './serial.workers.factory';
import {
    CalculatedProfile, DiveFactsFactory, Precision
} from 'scuba-physics';
import {
    ConsumptionResultDto, ConsumptionRequestDto, EventOptionsDto,
    ProfileRequestDto, ProfileResultDto, DiveInfoResultDto,
    DiveInfoRequestDto, CalculatedProfileDto, PlanRequestDto
} from './serialization.model';
import { DtoSerialization } from './dtoSerialization';
import { PlanRequestFactory } from './planRequestFactory';
import { IBackgroundTask } from '../workers/background-task';
import { Streamed } from './streamed';
import { DiveSchedule, DiveSchedules } from './dive.schedules';
import { UnitConversion } from './UnitConversion';
import { ReloadDispatcher } from './reloadDispatcher';
import { Logger } from './Logger';
import { ViewSwitchService } from './viewSwitchService';
import { WayPoint } from './wayPoint';
import { ApplicationSettingsService } from './ApplicationSettings';
import { IgnoredIssuesService } from './IgnoredIssues.service';
import { CertificationLimitsService } from './certificationLimits.service';
import { BoundEvent } from './models';


@Injectable()
export class PlannerService extends Streamed {
    private profileTask: IBackgroundTask<ProfileRequestDto, ProfileResultDto>;
    private consumptionTask: IBackgroundTask<ConsumptionRequestDto, ConsumptionResultDto>;
    private diveInfoTask: IBackgroundTask<DiveInfoRequestDto, DiveInfoResultDto>;
    private waypoints: WayPointsService;
    private ignoredIssues: IgnoredIssuesService;
    private certificationLimits: CertificationLimitsService;

    constructor(
        private schedules: DiveSchedules,
        private dispatcher: ReloadDispatcher,
        private viewSwitch: ViewSwitchService,
        private appSettings: ApplicationSettingsService,
        workerFactory: WorkersFactoryCommon,
        private units: UnitConversion) {
        super();

        this.waypoints = new WayPointsService(units);
        this.ignoredIssues = new IgnoredIssuesService(this.appSettings);
        this.certificationLimits = new CertificationLimitsService(this.appSettings);
        this.profileTask = workerFactory.createProfileWorker();
        this.profileTask.calculated$.pipe(takeUntil(this.unsubscribe$))
            .subscribe((data) => this.continueCalculation(data));
        this.profileTask.failed$.pipe(takeUntil(this.unsubscribe$))
            .subscribe(() => this.profileFailed());

        this.diveInfoTask = workerFactory.createDiveInfoWorker();
        this.diveInfoTask.calculated$.pipe(takeUntil(this.unsubscribe$))
            .subscribe((calculated) => this.finishDiveInfo(calculated));
        this.diveInfoTask.failed$.pipe(takeUntil(this.unsubscribe$))
            .subscribe(() => this.profileFailed());

        this.consumptionTask = workerFactory.createConsumptionWorker();
        this.consumptionTask.calculated$.pipe(takeUntil(this.unsubscribe$))
            .subscribe((data) => this.finishConsumption(data));
        this.consumptionTask.failed$.pipe(takeUntil(this.unsubscribe$))
            .subscribe(() => this.profileFailed());
    }

    /** Not called by default, needs to be called manually */
    public calculate(diveId: number): void {
        const dive = this.schedules.byId(diveId);
        if(!dive) {
            return;
        }

        Logger.debug(`Planner calculated: ${diveId}`);
        this.schedules.markStart(diveId);
        const profileRequest = this.createPlanRequest(dive);
        this.profileTask.calculate(profileRequest);
    }

    private continueCalculation(result: ProfileResultDto): void {
        // still we may assign result to wrong dive after a dive is removed and Ids are rearranged
        // but there should be following schedule to fix it
        const dive = this.schedules.byId(result.diveId);
        if(!dive) {
            return;
        }

        const tankData = dive.tanksService.tankData;
        const calculatedProfile = DtoSerialization.toProfile(result.profile, tankData);
        const diveResult = dive.diveResult;
        const wayPoints = this.wayPointsFromResult(calculatedProfile);
        const profile = calculatedProfile.errors.length > 0 ? [] : calculatedProfile.segments;
        diveResult.updateProfile(wayPoints, calculatedProfile.finalTissues, profile);

        if (diveResult.endsOnSurface) {
            this.processCalculatedProfile(result.profile, dive);
        } else {
            // fires info finished before the profile finished, case of error it doesn't matter
            diveResult.endFailed();
            this.sendFailedEvents();
        }
    }

    private processCalculatedProfile(calculatedProfile: CalculatedProfileDto, dive: DiveSchedule) {
        const infoRequest = this.createPlanRequest(dive) as DiveInfoRequestDto;
        infoRequest.calculatedProfile = calculatedProfile.segments;
        infoRequest.calculatedTissues = calculatedProfile.finalTissues;
        infoRequest.eventOptions = this.createEventOptions();
        const previousResult = this.schedules.previousDiveResult(dive.id);
        infoRequest.previousCns = previousResult?.cns ?? 0;
        infoRequest.previousCnsExposures = previousResult?.cnsExposures ?? [];
        this.diveInfoTask.calculate(infoRequest);

        const previousTissues = this.schedules.previousDiveTissues(dive.id);
        const consumptionRequest = {
            diveId: dive.id,
            isComplex: this.viewSwitch.isComplex,
            plan: infoRequest.plan,
            profile: calculatedProfile.segments,
            options: infoRequest.options,
            consumptionOptions: {
                diver: DtoSerialization.fromDiver(dive.optionsService.getDiver()),
                primaryTankReserve: this.appSettings.primaryTankReserve,
                stageTankReserve: this.appSettings.stageTankReserve,
                reserveStrategy: dive.optionsService.reserveStrategy
            },
            tanks: infoRequest.tanks,
            previousTissues: previousTissues,
            surfaceInterval: dive.surfaceInterval,
            rockBottomTime: this.useCustomRockBottom(dive) ? dive.depths.rockBottomTime : 0
        };

        this.consumptionTask.calculate(consumptionRequest);
        this.dispatcher.sendWayPointsCalculated(dive.id);
    }

    private createPlanRequest(dive: DiveSchedule): PlanRequestDto {
        const previousTissues = this.schedules.previousDiveTissues(dive.id);
        return PlanRequestFactory.create(dive, previousTissues);
    }

    private wayPointsFromResult(calculatedProfile: CalculatedProfile): WayPoint[] {
        if(calculatedProfile.errors.length > 0) {
            return [];
        }

        return this.waypoints.calculateWayPoints(calculatedProfile.segments);
    }

    private profileFailed(): void {
        // We are unable to distinguish, which profile failed, so panic and reset all.
        this.schedules.dives.forEach(d => d.diveResult.endFailed());
        this.sendFailedEvents();
    }

    private finishDiveInfo(diveInfoResult: DiveInfoResultDto): void {
        const dive = this.schedules.byId(diveInfoResult.diveId);
        if(!dive) {
            return;
        }

        const diveResult = dive.diveResult;
        const events = DtoSerialization.toEvents(diveInfoResult.events);
        const filteredEvents = this.ignoredIssues.filterIgnored(events.items)
            .map(e => new BoundEvent(this.units, e));
        const density = DtoSerialization.toDensity(diveInfoResult.density);
        // computed on the main thread, needs the profile already stored by the profile calculation
        const facts = DiveFactsFactory.fromProfile(diveResult.profile, dive.depths.segments.length,
            diveInfoResult.ceilings, dive.optionsService.getOptions(), dive.optionsService.isRebreather);
        diveResult.updateCertificationViolations(this.certificationLimits.check(facts));
        diveResult.updateDiveInfo(
            diveInfoResult.noDeco,
            dive.depths.notEnoughTime,
            dive.depths.planDuration,
            diveInfoResult.averageDepth,
            diveInfoResult.surfaceGradient,
            diveInfoResult.offgasingStartTime,
            diveInfoResult.offgasingStartDepth,
            diveInfoResult.otu,
            diveInfoResult.cns,
            density,
            // ceilings and overpressures have simple data, no custom conversion needed
            diveInfoResult.ceilings,
            diveInfoResult.tissueOverPressures,
            filteredEvents,
            diveInfoResult.dailyCns,
            diveInfoResult.cnsExposures,
            events.items,
            diveInfoResult.tissues
        );
        this.fireFinishedEvents(dive);
    }

    private finishConsumption(result: ConsumptionResultDto): void {
        const dive = this.schedules.byId(result.diveId);
        if(!dive) {
            return;
        }

        const tanks = dive.tanksService;
        // result of a plan with other tanks arrived after the tanks were changed, the following result will be applied
        // disabled tanks are not calculated, so they are not part of the result
        if (result.tanks.length !== tanks.enabledTanks.length) {
            return;
        }

        tanks.copyTanksConsumption(result.tanks);
        const diveResult = dive.diveResult;
        const turnPressure = tanks.calculateTurnPressure();
        // this needs to be moved to each gas or do we have other option?
        const needsReturn = dive.optionsService.needsReturn;
        const needsTurnPressure = needsReturn && tanks.singleTank;
        const needsTurnTime = needsReturn && dive.depths.turnTimeApplicable;
        const turnTime = Precision.floor(dive.depths.planDuration / 2);
        const emergencyAscentSegments = DtoSerialization.toSegments(result.emergencyAscent, tanks.tankData);
        const ascentStart = this.useCustomRockBottom(dive) ? dive.depths.rockBottomStart : dive.depths.startAscentTime;
        const emergencyAscent = this.waypoints.calculateWayPoints(emergencyAscentSegments, ascentStart);
        const consumedGases = DtoSerialization.toConsumedGases(result.gases);

        diveResult.updateConsumption(
            result.maxTime,
            result.timeToSurface,
            ascentStart,
            turnPressure,
            turnTime,
            needsTurnPressure,
            !tanks.enoughGas,
            emergencyAscent,
            consumedGases,
            needsTurnTime
        );

        this.fireFinishedEvents(dive);
    }

    /** Custom rock bottom time is available only in extended view */
    private useCustomRockBottom(dive: DiveSchedule): boolean {
        return this.viewSwitch.isComplex && dive.depths.rockBottomTimeValid;
    }

    private createEventOptions(): EventOptionsDto {
        return {
            maxDensity: this.appSettings.settings.maxGasDensity
        };
    }

    private fireFinishedEvents(dive: DiveSchedule) {
        if(!dive.diveResult.running) {
            this.dispatcher.sendInfoCalculated(dive.id);
        }
    }

    private sendFailedEvents(): void {
        // Fire events, because there will be no continuation.
        // But we dont know which one.
        // It is Ok to send waypoints calculated, since they are already set to empty.
        this.dispatcher.sendWayPointsCalculated();
        this.dispatcher.sendInfoCalculated();
    }
}
