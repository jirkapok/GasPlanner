import { MockInstance } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MdbTabComponent, MdbTabsComponent } from 'mdb-angular-ui-kit/tabs';

import { DiveInfoComponent } from './diveinfo.component';
import { PlannerService } from '../../shared/planner.service';
import { PreferencesStore } from '../../shared/preferencesStore';
import { ViewSwitchService } from '../../shared/viewSwitchService';
import { ReloadDispatcher } from '../../shared/reloadDispatcher';
import { DiveSchedule, DiveSchedules } from '../../shared/dive.schedules';
import { CircuitType, Tank } from 'scuba-physics';
import { ShareDiveService } from '../../shared/ShareDiveService';
import { renderOnPush } from '../../../testing/onPush.testing';
import { ResamplingService } from '../../shared/ResamplingService';
import { StopsFilter } from '../../shared/stopsFilter.service';
import { planTestProviders } from '../../../testing/plan.testing';
import { withCachedPlanning } from '../../../testing/cachedPlanning.testing';

const configureTestBed = (): void => {
    TestBed.configureTestingModule({
        imports: [DiveInfoComponent],
        declarations: [MdbTabComponent, MdbTabsComponent],
        providers: [...planTestProviders, ResamplingService, StopsFilter, ShareDiveService]
    });
};

const calculate = (diveId: number): void =>
    withCachedPlanning(() => TestBed.inject(PlannerService).calculate(diveId));

describe('DiveInfoComponent OnPush', () => {
    let fixture: ComponentFixture<DiveInfoComponent>;
    let element: HTMLElement;

    const showConsumedTab = async (): Promise<void> => {
        fixture.componentInstance.tabs?.setActiveTab(1);
        await fixture.whenStable();
    };

    const prepareMccrDive = (): DiveSchedule => {
        const dive = TestBed.inject(DiveSchedules).selected;
        TestBed.inject(ViewSwitchService).isComplex = true;
        dive.tanksService.loadFrom([new Tank(12, 200, 21), new Tank(3, 200, 100), new Tank(11, 200, 50)]);
        dive.optionsService.circuit = CircuitType.mccr;
        TestBed.inject(ReloadDispatcher).sendOptionsChanged();
        return dive;
    };

    beforeEach(async () => {
        configureTestBed();
        fixture = await renderOnPush(DiveInfoComponent);
        element = fixture.nativeElement as HTMLElement;
    });

    it('renders total dive time calculated outside Angular events', async () => {
        const before = element.querySelector('#total-dive-time-value')?.textContent;

        calculate(1);
        await fixture.whenStable();

        const after = element.querySelector('#total-dive-time-value')?.textContent;
        expect(after).not.toEqual(before);
    });

    it('renders tank chart after consumption finished outside Angular events', async () => {
        await showConsumedTab();
        expect(element.querySelectorAll('app-tankchart').length).toEqual(0);

        calculate(1);
        await fixture.whenStable();

        expect(element.querySelectorAll('app-tankchart').length).toEqual(1);
    });

    it('open circuit consumed tanks are not grouped', async () => {
        await showConsumedTab();
        calculate(1);
        await fixture.whenStable();

        expect(element.querySelector('#rebreatherTanksTitle')).toBeNull();
        expect(element.querySelector('#bailoutTanksTitle')).toBeNull();
    });

    it('closed circuit consumed tanks are grouped to rebreather and bailout', async () => {
        const dive = prepareMccrDive();
        await showConsumedTab();
        calculate(dive.id);
        await fixture.whenStable();

        expect(element.querySelector('#rebreatherTanksTitle')?.textContent).toContain('diveInfo.rebreatherTanks');
        expect(element.querySelector('#bailoutTanksTitle')?.textContent).toContain('diveInfo.bailoutTanks');
        expect(element.querySelector('#tankChartRole-1')?.textContent).toContain('tanksComplex.diluent');
        expect(element.querySelector('#tankChartRole-2')?.textContent).toContain('tanksComplex.oxygen');
        expect(element.querySelector('#tankChartRole-3')).toBeNull();
        expect(element.querySelectorAll('app-tankchart').length).toEqual(3);
    });

    it('reuses tank charts after the selected dive switched', async () => {
        const schedules = TestBed.inject(DiveSchedules);
        TestBed.inject(ViewSwitchService).isComplex = true;
        const second = schedules.add();
        schedules.dives.forEach(d => d.tanksService.addTank());
        schedules.selected = schedules.dives[0];
        await showConsumedTab();
        schedules.dives.forEach(d => calculate(d.id));
        await fixture.whenStable();
        const firstChart = element.querySelector('app-tankchart');
        expect(firstChart).not.toBeNull();

        schedules.selected = second;
        await fixture.whenStable();

        expect(element.querySelector('app-tankchart')).toBe(firstChart);
    });

    it('rebreather total dive time shows bailout runtime', async () => {
        calculate(prepareMccrDive().id);
        await fixture.whenStable();

        const bailoutRuntime = element.querySelector('#bailout-dive-time-value');
        expect(bailoutRuntime).not.toBeNull();
        expect(bailoutRuntime?.textContent?.trim()).not.toEqual('');
    });

    it('rebreather bailout runtime is labeled', async () => {
        calculate(prepareMccrDive().id);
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
        calculate(1);
        await fixture.whenStable();

        expect(element.querySelector('#bailout-dive-time-value')).toBeNull();
    });

    it('renders gas chart after consumption finished outside Angular events', async () => {
        TestBed.inject(ViewSwitchService).switchConsumption();
        await showConsumedTab();

        calculate(1);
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
            calculate(1);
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
