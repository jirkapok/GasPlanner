import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { MdbModalService } from 'mdb-angular-ui-kit/modal';
import { WorkersFactoryCommon } from '../serial.workers.factory';
import { PreferencesStore } from '../preferencesStore';
import { PlannerService } from '../planner.service';
import { UnitConversion } from '../UnitConversion';
import { ViewSwitchService } from '../viewSwitchService';
import { Preferences } from '../preferences';
import { ViewStates } from '../viewStates';
import { SubViewStorage } from '../subViewStorage';
import { SettingsNormalizationService } from '../settings-normalization.service';
import { WayPointsService } from '../waypoints.service';
import { DiveSchedule, DiveSchedules } from '../dive.schedules';
import { ReloadDispatcher } from '../reloadDispatcher';
import { ApplicationSettingsService } from '../ApplicationSettings';
import { LanguageService } from '../language.service';
import { provideTestTranslate } from '../../../testing/translate-testing.helpers';
import { OptionExtensions } from '../Options.testing';
import { FileTransferService } from './file-transfer.service';

/** Providers needed to build and calculate dives in UDDF service specs */
export const uddfTestingProviders = [
    provideHttpClient(withXhr()),
    provideHttpClientTesting(),
    WorkersFactoryCommon,
    PreferencesStore, PlannerService,
    UnitConversion, ViewSwitchService,
    Preferences, ViewStates, SubViewStorage,
    SettingsNormalizationService,
    WayPointsService, DiveSchedules,
    ReloadDispatcher, ApplicationSettingsService,
    MdbModalService, LanguageService, provideTestTranslate(),
    FileTransferService
];

export class UddfTesting {
    public static calculate(dive: DiveSchedule): void {
        TestBed.inject(PlannerService).calculate(dive.id);
    }

    /** 30 m dive on air with simple speeds */
    public static simpleDive(dive: DiveSchedule): void {
        OptionExtensions.applySimpleSpeeds(dive.optionsService.getOptions());
        dive.depths.plannedDepth = 30;
        UddfTesting.calculate(dive);
    }

    /** 50 m trimix dive with EAN50 deco gas and two levels */
    public static trimixDive(dive: DiveSchedule): void {
        OptionExtensions.applySimpleSpeeds(dive.optionsService.getOptions());
        const tanks = dive.tanksService;
        tanks.tanks[0].o2 = 18;
        tanks.tanks[0].he = 45;
        tanks.addTank();
        tanks.tanks[1].o2 = 50;
        const depths = dive.depths;
        depths.plannedDepth = 50;
        depths.addSegment();
        const levels = depths.levels;
        levels[2].endDepth = 40;
        levels[2].duration = 5;
        depths.levelChanged();
        UddfTesting.calculate(dive);
    }
}
