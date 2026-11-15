import { ITankBound, TankDto } from 'scuba-physics';
import { Injectable } from '@angular/core';
import _ from 'lodash';
import { AppOptionsDto, AppPreferences, AppPreferencesDto, AppStates, DiveDto } from './serialization.model';
import { DtoSerialization } from './dtoSerialization';
import { UnitConversion } from './UnitConversion';
import { ViewSwitchService } from './viewSwitchService';
import { KnownViews, ViewStates } from './viewStates';
import { DiveSetup, TankBound } from './models';
import { DiveSchedule, DiveSchedules } from './dive.schedules';
import { DashBoardViewState } from './views.model';
import { ApplicationSettingsService } from './ApplicationSettings';
import { QuizService } from './learn/quiz.service';
import { LanguageService } from './language.service';

@Injectable()
export class Preferences {
    constructor(
        private viewSwitch: ViewSwitchService,
        private units: UnitConversion,
        private schedules: DiveSchedules,
        private appSettings: ApplicationSettingsService,
        private viewStates: ViewStates,
        private quizService: QuizService,
        private languages: LanguageService
    ) { }

    private static loadWorkingPressure(source: TankDto[], target: ITankBound[]): void {
        for (let index = 0; index < target.length; index++) {
            const loadedWorkingPressure = source[index].workPressure;

            // to prevent load 0 in imperial units, for metrics, 0 is default anyway
            if(loadedWorkingPressure > 0) {
                target[index].workingPressureBars = loadedWorkingPressure;
            }
        }
    }

    /** Missing value means enabled, to keep older stored data compatible */
    private static loadEnabled(source: TankDto[], target: TankBound[]): void {
        for (let index = 0; index < target.length; index++) {
            target[index].enabled = source[index].enabled !== false;
        }
    }

    public toPreferences(): AppPreferences {
        return {
            states: this.toStates(),
            options: this.toAppSettings(),
            dives: this.toDives(),
            quizSessions: this.quizService.serializeSessions()
        };
    }

    public applyApp(loaded: AppPreferences): void {
        this.quizService.loadFrom(loaded.quizSessions);

        this.applyLoaded(loaded);
        this.viewStates.loadFrom(loaded.states);
        const mainView = this.viewStates.get<DashBoardViewState>(KnownViews.dashboard);

        if(mainView) {
            this.schedules.setSelectedIndex(mainView.selectedDiveIndex);
        }
    }

    public toDive(): DiveDto {
        return this.toDiveFrom(this.schedules.selected);
    }

    public loadDive(diveSchedule: DiveSchedule, loadedDive: DiveDto): void {
        const setup = this.toDiveSetup(loadedDive);
        diveSchedule.optionsService.loadFrom(setup.options, setup.diver);
        diveSchedule.tanksService.loadFrom(setup.tanks);
        Preferences.loadWorkingPressure(loadedDive.tanks, diveSchedule.tanksService.tanks);
        Preferences.loadEnabled(loadedDive.tanks, diveSchedule.tanksService.tanks);
        diveSchedule.depths.loadFrom(setup.segments, loadedDive.rockBottomTime ?? 0);

        if(loadedDive.surfaceInterval) {
            diveSchedule.surfaceInterval = loadedDive.surfaceInterval;
        }
    }

    public addLoaded(loaded: DiveDto): DiveSchedule {
        const added = this.schedules.add();
        this.loadDive(added, loaded);
        return added;
    }

    public toDiveFrom(dive: DiveSchedule): DiveDto {
        const surfaceInterval = dive.isRepetitive ? dive.surfaceInterval : undefined;
        return {
            options: DtoSerialization.fromOptions(dive.optionsService.getOptions()),
            diver: DtoSerialization.fromDiver(dive.optionsService.getDiver()),
            tanks: DtoSerialization.fromTanks(dive.tanksService.tanks),
            plan: DtoSerialization.fromSegments(dive.depths.segments),
            surfaceInterval: surfaceInterval,
            rockBottomTime: dive.depths.rockBottomTime
        };
    }

    private applyLoaded(loaded: AppPreferencesDto): void {
        // first apply units to prevent loading of invalid values
        this.units.imperialUnits = loaded.options.imperialUnits;
        this.languages.setLanguage(loaded.options.language);
        this.applyDives(loaded.dives);
        this.appSettings.loadFrom(loaded.options);

        // now we are able to switch the view
        this.viewSwitch.isComplex = loaded.options.isComplex;
        this.viewSwitch.consumptionInLiters = loaded.options.consumptionInLiters;
        this.viewSwitch.showBailoutProfile = loaded.options.showBailoutProfile ?? false;
        // not using normalization to fix values here, because expecting they are valid
    }

    private applyDives(loaded: DiveDto[]): void {
        if(loaded.length > 0) {
            // consider better way than rebuild dives from scratch
            this.schedules.clear();
            this.loadDive(this.schedules.dives[0], loaded[0]);

            for (let index = 1; index < loaded.length; index++) {
                this.addLoaded(loaded[index]);
            }
        }
    }

    private toDiveSetup(loadedDive: DiveDto): DiveSetup {
        const tanks = DtoSerialization.toTanks(loadedDive.tanks);
        return {
            diver: DtoSerialization.toDiver(loadedDive.diver),
            options: DtoSerialization.toOptions(loadedDive.options),
            tanks: tanks,
            segments: DtoSerialization.toSegments(loadedDive.plan, tanks)
        };
    }

    private toAppSettings(): AppOptionsDto {
        const settings = this.appSettings.settings;
        return {
            imperialUnits: this.units.imperialUnits,
            isComplex: this.viewSwitch.isComplex,
            consumptionInLiters: this.viewSwitch.consumptionInLiters,
            showBailoutProfile: this.viewSwitch.showBailoutProfile,
            language: this.languages.currentCode,
            maxDensity: settings.maxGasDensity,
            primaryTankReserve: settings.primaryTankReserve,
            stageTankReserve: settings.stageTankReserve,
            icdIgnored: settings.icdIgnored,
            densityIgnored: settings.densityIgnored,
            noDecoIgnored: settings.noDecoIgnored,
            missingAirBreakIgnored: settings.missingAirBreakIgnored,
            certificationLimits: settings.certificationLimits,
            hideBeyondCertifications: settings.hideBeyondCertifications
        };
    }

    private toDives(): DiveDto[] {
        return _(this.schedules.dives)
            .map(d => this.toDiveFrom(d))
            .value();
    }

    private toStates(): AppStates {
        return {
            lastScreen: this.viewStates.lastView,
            states: this.viewStates.all
        };
    }
}
