import { MockInstance } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DatePipe } from '@angular/common';
import { MdbTabComponent, MdbTabsComponent } from 'mdb-angular-ui-kit/tabs';

import { DiveInfoComponent } from './diveinfo.component';
import { UnitConversion } from '../../shared/UnitConversion';
import { PlannerService } from '../../shared/planner.service';
import { WorkersFactoryCommon } from '../../shared/serial.workers.factory';
import { WayPointsService } from '../../shared/waypoints.service';
import { SubViewStorage } from '../../shared/subViewStorage';
import { ViewStates } from '../../shared/viewStates';
import { PreferencesStore } from '../../shared/preferencesStore';
import { Preferences } from '../../shared/preferences';
import { ViewSwitchService } from '../../shared/viewSwitchService';
import { ReloadDispatcher } from '../../shared/reloadDispatcher';
import { DiveSchedules } from '../../shared/dive.schedules';
import { CircuitType, Tank } from 'scuba-physics';
import { ShareDiveService } from '../../shared/ShareDiveService';
import { MdbModalService } from 'mdb-angular-ui-kit/modal';
import { provideTestTranslate } from '../../../testing/translate-testing.helpers';
import { LanguageService } from '../../shared/language.service';
import { ApplicationSettingsService } from '../../shared/ApplicationSettings';
import { renderOnPush } from '../../../testing/onPush.testing';
import { StandardGradientsService } from '../../shared/standard-gradients.service';
import { ResamplingService } from '../../shared/ResamplingService';
import { StopsFilter } from '../../shared/stopsFilter.service';

const configureTestBed = (): void => {
    TestBed.configureTestingModule({
        imports: [DiveInfoComponent],
        declarations: [MdbTabComponent, MdbTabsComponent],
        providers: [
            UnitConversion, PlannerService, SubViewStorage,
            WorkersFactoryCommon, WayPointsService, ResamplingService,
            ViewStates, PreferencesStore, Preferences, StopsFilter,
            ViewSwitchService, ReloadDispatcher, StandardGradientsService,
            DiveSchedules, ShareDiveService, ApplicationSettingsService, DatePipe,
            MdbModalService, provideTestTranslate(), LanguageService
        ]
    });
};

describe('DiveInfoComponent OnPush', () => {
    let fixture: ComponentFixture<DiveInfoComponent>;
    let element: HTMLElement;

    const showConsumedTab = async (): Promise<void> => {
        fixture.componentInstance.tabs?.setActiveTab(1);
        await fixture.whenStable();
    };

    beforeEach(async () => {
        configureTestBed();
        fixture = await renderOnPush(DiveInfoComponent);
        element = fixture.nativeElement as HTMLElement;
    });

    it('renders total dive time calculated outside Angular events', async () => {
        const before = element.querySelector('#total-dive-time-value')?.textContent;

        TestBed.inject(PlannerService).calculate(1);
        await fixture.whenStable();

        const after = element.querySelector('#total-dive-time-value')?.textContent;
        expect(after).not.toEqual(before);
    });

    it('renders tank chart after consumption finished outside Angular events', async () => {
        await showConsumedTab();
        expect(element.querySelectorAll('app-tankchart').length).toEqual(0);

        TestBed.inject(PlannerService).calculate(1);
        await fixture.whenStable();

        expect(element.querySelectorAll('app-tankchart').length).toEqual(1);
    });

    it('open circuit consumed tanks are not grouped', async () => {
        await showConsumedTab();
        TestBed.inject(PlannerService).calculate(1);
        await fixture.whenStable();

        expect(element.querySelector('#rebreatherTanksTitle')).toBeNull();
        expect(element.querySelector('#bailoutTanksTitle')).toBeNull();
    });

    it('closed circuit consumed tanks are grouped to rebreather and bailout', async () => {
        const dive = TestBed.inject(DiveSchedules).selected;
        TestBed.inject(ViewSwitchService).isComplex = true;
        dive.tanksService.loadFrom([new Tank(12, 200, 21), new Tank(3, 200, 100), new Tank(11, 200, 50)]);
        dive.optionsService.circuit = CircuitType.mccr;
        TestBed.inject(ReloadDispatcher).sendOptionsChanged();
        await showConsumedTab();
        TestBed.inject(PlannerService).calculate(dive.id);
        await fixture.whenStable();

        expect(element.querySelector('#rebreatherTanksTitle')?.textContent).toContain('diveInfo.rebreatherTanks');
        expect(element.querySelector('#bailoutTanksTitle')?.textContent).toContain('diveInfo.bailoutTanks');
        expect(element.querySelector('#tankChartRole-1')?.textContent).toContain('tanksComplex.diluent');
        expect(element.querySelector('#tankChartRole-2')?.textContent).toContain('tanksComplex.oxygen');
        expect(element.querySelector('#tankChartRole-3')).toBeNull();
        expect(element.querySelectorAll('app-tankchart').length).toEqual(3);
    });

    it('rebreather total dive time shows bailout runtime', async () => {
        const dive = TestBed.inject(DiveSchedules).selected;
        TestBed.inject(ViewSwitchService).isComplex = true;
        dive.tanksService.loadFrom([new Tank(12, 200, 21), new Tank(3, 200, 100), new Tank(11, 200, 50)]);
        dive.optionsService.circuit = CircuitType.mccr;
        TestBed.inject(ReloadDispatcher).sendOptionsChanged();
        TestBed.inject(PlannerService).calculate(dive.id);
        await fixture.whenStable();

        const bailoutRuntime = element.querySelector('#bailout-dive-time-value');
        expect(bailoutRuntime).not.toBeNull();
        expect(bailoutRuntime?.textContent?.trim()).not.toEqual('');
    });

    it('rebreather bailout runtime is labeled', async () => {
        const dive = TestBed.inject(DiveSchedules).selected;
        TestBed.inject(ViewSwitchService).isComplex = true;
        dive.tanksService.loadFrom([new Tank(12, 200, 21), new Tank(3, 200, 100), new Tank(11, 200, 50)]);
        dive.optionsService.circuit = CircuitType.mccr;
        TestBed.inject(ReloadDispatcher).sendOptionsChanged();
        TestBed.inject(PlannerService).calculate(dive.id);
        await fixture.whenStable();

        expect(element.querySelector('#bailout-dive-time-label')?.textContent).toContain('diveInfo.bailoutRuntime');
        const cellText = element.querySelector('#bailout-dive-time-value')?.parentElement?.textContent ?? '';
        expect(cellText).toMatch(/diveInfo\.bailoutRuntime\s+\d/);
    });

    it('failed rebreather calculation has no bailout runtime', async () => {
        const dive = TestBed.inject(DiveSchedules).selected;
        dive.optionsService.circuit = CircuitType.mccr;
        TestBed.inject(ReloadDispatcher).sendOptionsChanged();
        dive.diveResult.endFailed();
        await fixture.whenStable();

        expect(element.querySelector('#bailout-dive-time-value')).toBeNull();
    });

    it('open circuit total dive time has no bailout runtime', async () => {
        TestBed.inject(PlannerService).calculate(1);
        await fixture.whenStable();

        expect(element.querySelector('#bailout-dive-time-value')).toBeNull();
    });

    it('renders gas chart after consumption finished outside Angular events', async () => {
        TestBed.inject(ViewSwitchService).switchConsumption();
        await showConsumedTab();

        TestBed.inject(PlannerService).calculate(1);
        await fixture.whenStable();

        expect(element.querySelectorAll('app-gaschart').length).toEqual(1);
    });
});

describe('DiveInfoComponent', () => {
    let component: DiveInfoComponent;
    let fixture: ComponentFixture<DiveInfoComponent>;

    beforeEach(() => {
        configureTestBed();
        fixture = TestBed.createComponent(DiveInfoComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    describe('In liters switch', () => {
        let planner: PlannerService;
        let viewSwitch: ViewSwitchService;
        let saveSpy: MockInstance;

        const consumedTab = (): HTMLElement => {
            component.tabs?.setActiveTab(1);
            fixture.detectChanges();
            return fixture.nativeElement as HTMLElement;
        };

        const toggle = (): void => {
            const input = (fixture.nativeElement as HTMLElement).querySelector('#consumptionInLiters') as HTMLInputElement;
            input.click();
            fixture.detectChanges();
        };

        beforeEach(() => {
            planner = TestBed.inject(PlannerService);
            viewSwitch = TestBed.inject(ViewSwitchService);
            saveSpy = vi.spyOn(TestBed.inject(PreferencesStore), 'save').mockImplementation(() => {});
            planner.calculate(1);
            consumedTab();
        });

        it('Shows tanks by default', () => {
            const element = consumedTab();
            expect(element.querySelectorAll('app-tankchart').length).toEqual(1);
            expect(element.querySelectorAll('app-gaschart').length).toEqual(0);
        });

        it('Switch shows consumption by gas', () => {
            toggle();
            const element = consumedTab();
            expect(viewSwitch.consumptionInLiters).toBe(true);
            expect(element.querySelectorAll('app-gaschart').length).toEqual(1);
            expect(element.querySelectorAll('app-tankchart').length).toEqual(0);
        });

        it('Switch saves preferences', () => {
            toggle();
            expect(saveSpy).toHaveBeenCalledTimes(1);
        });

        it('Switch does not recalculate', () => {
            const calculateSpy = vi.spyOn(planner, 'calculate').mockImplementation(() => {});
            toggle();
            toggle();
            expect(viewSwitch.consumptionInLiters).toBe(false);
            expect(calculateSpy).not.toHaveBeenCalled();
        });
    });
});

describe('DiveInfoComponent view switch', () => {
    it('renders consumption in liters switched outside the component', async () => {
        configureTestBed();
        const fixture = await renderOnPush(DiveInfoComponent);
        const checkbox = (): HTMLInputElement | null =>
            (fixture.nativeElement as HTMLElement).querySelector('#consumptionInLiters');
        fixture.componentInstance.tabs?.setActiveTab(1);
        await fixture.whenStable();
        expect(checkbox()?.checked).toBe(false);

        TestBed.inject(ViewSwitchService).consumptionInLiters = true;
        await fixture.whenStable();

        expect(checkbox()?.checked).toBe(true);
    });
});
