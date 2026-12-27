import { DecimalPipe } from '@angular/common';
import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture, inject, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MdbModalService } from 'mdb-angular-ui-kit/modal';
import { By } from '@angular/platform-browser';
import { HighestDensity, Time } from 'scuba-physics';
import { DepthsService } from '../../shared/depths.service';
import { InputControls } from '../../shared/inputcontrols';
import { OptionsService } from '../../shared/options.service';
import { PlannerService } from '../../shared/planner.service';
import { WorkersFactoryCommon } from '../../shared/serial.workers.factory';
import { UnitConversion } from '../../shared/UnitConversion';
import { DepthsSimpleComponent } from './depths-simple.component';
import { ValidatorGroups } from '../../shared/ValidatorGroups';
import { ViewSwitchService } from '../../shared/viewSwitchService';
import { WayPointsService } from '../../shared/waypoints.service';
import { SubViewStorage } from '../../shared/subViewStorage';
import { ViewStates } from '../../shared/viewStates';
import { PreferencesStore } from '../../shared/preferencesStore';
import { Preferences } from '../../shared/preferences';
import { DiveSchedules } from '../../shared/dive.schedules';
import { ReloadDispatcher } from '../../shared/reloadDispatcher';
import { SurfaceIntervalComponent } from '../surface-interval/surface-interval.component';
import { DepthComponent } from '../depth/depth.component';
import { LanguageService } from '../../shared/language.service';
import { provideTestTranslate } from '../../../testing/translate-testing.helpers';
import { renderOnPush } from '../../../testing/onPush.testing';
import { planTestProviders } from '../../../testing/plan.testing';


export class SimpleDepthsPage {
    constructor(private fixture: ComponentFixture<DepthsSimpleComponent>) { }

    public get durationInput(): HTMLInputElement {
        return this.fixture.debugElement.query(By.css('#duration')).nativeElement as HTMLInputElement;
    }

    public get surfaceIntervalInput(): HTMLInputElement {
        return this.fixture.debugElement.query(By.css('#surfaceInterval')).nativeElement as HTMLInputElement;
    }

    public get applyMaxDurationButton(): HTMLButtonElement {
        return this.fixture.debugElement.query(By.css('#btnApplyDuration')).nativeElement as HTMLButtonElement;
    }

    public get applyNdlButton(): HTMLButtonElement {
        return this.fixture.debugElement.query(By.css('#btnApplyNdl')).nativeElement as HTMLButtonElement;
    }

    public get depthInput(): HTMLInputElement {
        return this.fixture.debugElement.query(By.css('#depthField')).nativeElement as HTMLInputElement;
    }
}

describe('Depths Simple Component', () => {
    let component: DepthsSimpleComponent;
    let depths: DepthsService;
    let fixture: ComponentFixture<DepthsSimpleComponent>;
    let simplePage: SimpleDepthsPage;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ReactiveFormsModule, SurfaceIntervalComponent, DepthsSimpleComponent, DepthComponent],
            providers: [
                WorkersFactoryCommon, PlannerService,
                UnitConversion, InputControls, DiveSchedules,
                OptionsService, ValidatorGroups,
                DecimalPipe, ViewSwitchService, WayPointsService,
                SubViewStorage, ViewStates, PreferencesStore,
                Preferences, ReloadDispatcher, MdbModalService,
                LanguageService, provideTestTranslate()
            ]
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(DepthsSimpleComponent);
        component = fixture.componentInstance;
        depths = component.depths;
        fixture.detectChanges();
        simplePage = new SimpleDepthsPage(fixture);
    });

    it('Duration change enforces calculation', inject([ReloadDispatcher], (dispatcher: ReloadDispatcher) => {
        let eventFired = false;
        dispatcher.depthChanged$.subscribe(() => eventFired = true);
        simplePage.durationInput.value = '20';
        simplePage.durationInput.dispatchEvent(new Event('input'));
        expect(eventFired).toBeTruthy();
    }));

    describe('Duration reloaded enforced by', () => {
        it('Apply max NDL', inject([DiveSchedules, ReloadDispatcher],
            (schedule: DiveSchedules, dispatcher: ReloadDispatcher) => {
                let eventFired = false;
                dispatcher.depthChanged$.subscribe(() => eventFired = true );
                schedule.selected.diveResult.updateDiveInfo(21, false, 0,0,0,0,0,0,0, HighestDensity.createDefault(),
                    [], [], [], 0, [], []);
                const assignDurationSpy = vi.spyOn(schedule.selected.depths, 'applyNdlDuration');
                simplePage.applyNdlButton.click();
                expect(assignDurationSpy).toHaveBeenCalledWith();
                expect(schedule.selected.depths.planDuration).toBe(21);
                expect(eventFired).toBeTruthy();
            }));

        it('Apply max duration', inject([DiveSchedules, ReloadDispatcher],
            (schedule: DiveSchedules, dispatcher: ReloadDispatcher) => {
                let eventFired = false;
                schedule.selected.diveResult.updateConsumption(19, 0, 0, 0, 0, false, false, []);
                dispatcher.depthChanged$.subscribe(() => eventFired = true );
                simplePage.applyMaxDurationButton.click();
                expect(eventFired).toBeTruthy();
                expect(simplePage.durationInput.value).toBe('19');
            }));
    });

    it('wrong duration doesn\'t call calculate', () => {
        const durationSpy = vi.spyOn(depths, 'planDuration', 'get');

        simplePage.durationInput.value = 'aaa';
        simplePage.durationInput.dispatchEvent(new Event('input'));
        expect(durationSpy).not.toHaveBeenCalled();
    });

    describe('Max narcotic depth', () => {
        it('Is calculated 30 m for Air with 30m max. narcotic depth option', inject([DiveSchedules],
            (schedules: DiveSchedules) => {
                depths.applyMaxDepth();
                expect(schedules.selected.depths.plannedDepthMeters).toBe(30);
            }));

        it('Max narcotic depth is applied', inject([DiveSchedules],
            (schedules: DiveSchedules) => {
                const selected = schedules.selected;
                selected.tanksService.firstTank.o2 = 50;
                selected.depths.applyMaxDepth();
                expect(selected.depths.plannedDepthMeters).toBe(18);
            }));
    });

    describe('Surface interval validation', () => {
        it('Does apply valid value', inject([DiveSchedules],
            (schedules: DiveSchedules) => {
                schedules.add();
                fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
                fixture.detectChanges();
                simplePage.surfaceIntervalInput.value = '02:30';
                simplePage.surfaceIntervalInput.dispatchEvent(new Event('input'));
                expect(schedules.selected.surfaceInterval).toBe(Time.oneMinute * 150);
            }));

        it('Does not apply invalid value', inject([DiveSchedules],
            (schedules: DiveSchedules) => {
                schedules.add();
                schedules.selected.surfaceInterval = Time.oneHour; // to switch from readonly
                fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
                fixture.detectChanges();
                simplePage.surfaceIntervalInput.value = '02:aa';
                simplePage.surfaceIntervalInput.dispatchEvent(new Event('input'));
                expect(schedules.selected.surfaceInterval).toEqual(Time.oneHour);
                expect(component.simpleForm.invalid).toBeTruthy();
            }));
    });

    describe('Depth imperial', () => {
        beforeEach(() => {
            component.units.imperialUnits = true;
            fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
            fixture.detectChanges();
        });

        it('Applies max depth', () => {
            component.assignMaxDepth();
            fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
            fixture.detectChanges();
            expect(simplePage.depthInput.value).toBeCloseTo(98.4, 1);
        });

        it('Applies depth', () => {
            simplePage.depthInput.value = '20';
            simplePage.depthInput.dispatchEvent(new Event('input'));
            expect(depths.plannedDepth).toBeCloseTo(20);
        });
    });
    it('header shows certification warning for depths', () => {
        const header = (fixture.nativeElement as HTMLElement).querySelector('app-card-header');
        expect(header?.querySelector('app-certification-warning[area="depths"]')).not.toBeNull();
    });
});

describe('Depths Simple Component OnPush', () => {
    it('renders surface interval of the dive selected outside the component', async () => {
        TestBed.configureTestingModule({
            imports: [ReactiveFormsModule, DepthsSimpleComponent],
            providers: planTestProviders
        });
        const fixture = await renderOnPush(DepthsSimpleComponent);
        const surfaceInterval = (): Element | null => (fixture.nativeElement as HTMLElement).querySelector('app-surface-interval');
        expect(surfaceInterval()).toBeNull();
        const schedules = TestBed.inject(DiveSchedules);

        schedules.selected = schedules.add();
        await fixture.whenStable();

        expect(surfaceInterval()).not.toBeNull();
    });
});

describe('Depths Simple Component OnPush best mix', () => {
    it('renders best mix of maximum ppO2 changed outside the component', async () => {
        TestBed.configureTestingModule({
            imports: [ReactiveFormsModule, DepthsSimpleComponent],
            providers: planTestProviders
        });
        const fixture = await renderOnPush(DepthsSimpleComponent);
        const text = (): string | null => (fixture.nativeElement as HTMLElement).textContent;
        const before = text();

        TestBed.inject(DiveSchedules).selectedOptions.maxPpO2 = 1.6;
        TestBed.inject(ReloadDispatcher).sendOptionsChanged();
        await fixture.whenStable();

        expect(text()).not.toEqual(before);
    });
});

describe('Depths Simple Component OnPush removed dive', () => {
    it('hides surface interval after the previous dive was removed', async () => {
        TestBed.configureTestingModule({
            imports: [ReactiveFormsModule, DepthsSimpleComponent],
            providers: planTestProviders
        });
        const fixture = await renderOnPush(DepthsSimpleComponent);
        const surfaceInterval = (): Element | null => (fixture.nativeElement as HTMLElement).querySelector('app-surface-interval');
        const schedules = TestBed.inject(DiveSchedules);
        const first = schedules.selected;
        schedules.selected = schedules.add();
        await fixture.whenStable();
        expect(surfaceInterval()).not.toBeNull();

        schedules.remove(first);
        await fixture.whenStable();

        expect(surfaceInterval()).toBeNull();
    });
});
