import { DatePipe, DecimalPipe } from '@angular/common';
import { ComponentFixture, TestBed, inject } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { DepthsService } from '../../shared/depths.service';
import { InputControls } from '../../shared/inputcontrols';
import { PlannerService } from '../../shared/planner.service';
import { WorkersFactoryCommon } from '../../shared/serial.workers.factory';
import { UnitConversion } from '../../shared/UnitConversion';
import { DepthsComplexComponent } from './depths-complex.component';
import { ValidatorGroups } from '../../shared/ValidatorGroups';
import { ViewSwitchService } from '../../shared/viewSwitchService';
import { WayPointsService } from '../../shared/waypoints.service';
import { SubViewStorage } from '../../shared/subViewStorage';
import { ViewStates } from '../../shared/viewStates';
import { PreferencesStore } from '../../shared/preferencesStore';
import { Preferences } from '../../shared/preferences';
import { DiveResults } from '../../shared/diveresults';
import { ReloadDispatcher } from '../../shared/reloadDispatcher';
import { DiveSchedules } from '../../shared/dive.schedules';
import { ApplicationSettingsService } from '../../shared/ApplicationSettings';
import { MdbModalService } from 'mdb-angular-ui-kit/modal';
import { LanguageService } from '../../shared/language.service';
import { provideTestTranslate } from '../../../testing/translate-testing.helpers';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { renderOnPush } from '../../../testing/onPush.testing';
import { planTestProviders } from '../../../testing/plan.testing';

export class ComplexDepthsPage {
    constructor(private fixture: ComponentFixture<DepthsComplexComponent>) { }

    public get addLevelButton(): HTMLButtonElement {
        return this.fixture.debugElement.query(By.css('#addLevel')).nativeElement as HTMLButtonElement;
    }

    public debugElement(id: string): HTMLInputElement {
        const found = this.fixture.debugElement.query(By.css(id));
        return found.nativeElement as HTMLInputElement;
    }

    public removeLevelButton(index: number): HTMLButtonElement {
        const id = `#removeLevel-${index}`;
        const debugElement = this.fixture.debugElement.query(By.css(id));
        return debugElement.nativeElement as HTMLButtonElement;
    }

    public durationInput(index: number): HTMLInputElement {
        const id = `#durationItem-${index}`;
        return this.debugElement(id);
    }

    public depthInput(index: number): HTMLInputElement {
        const id = `#depthItem-${index}`;
        return this.debugElement(id);
    }

    public removeButtons(): number {
        const id = '[id^="removeLevel"]';
        const found = this.fixture.debugElement.queryAll(By.css(id));
        return found.length;
    }
}

describe('Depths Complex Component', () => {
    let depths: DepthsService;
    let fixture: ComponentFixture<DepthsComplexComponent>;
    let complexPage: ComplexDepthsPage;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ReactiveFormsModule, DepthsComplexComponent],
            providers: [
                WorkersFactoryCommon, PlannerService,
                UnitConversion, InputControls,
                ValidatorGroups, DecimalPipe, DatePipe,
                ViewSwitchService, WayPointsService,
                SubViewStorage, ViewStates, DiveSchedules,
                PreferencesStore, Preferences,
                DiveResults, ReloadDispatcher,
                ApplicationSettingsService,
                MdbModalService, LanguageService, provideTestTranslate(),
                provideNoopAnimations()
            ]
        })
            .compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(DepthsComplexComponent);
        depths = TestBed.inject(DiveSchedules).selected.depths;
        fixture.detectChanges();
        complexPage = new ComplexDepthsPage(fixture);
    });

    it('Offers only enabled tanks', () => {
        const tanks = TestBed.inject(DiveSchedules).selected.tanksService;
        tanks.addTank();
        tanks.setEnabled(tanks.tanks[1], false);
        expect(fixture.componentInstance.tanks.length).toBe(1);
    });

    it('Switch to simple view', () => {
        fixture.detectChanges();
        complexPage.durationInput(1).value = '20';
        complexPage.durationInput(1).dispatchEvent(new Event('input'));

        expect(depths.planDuration).toBe(21.7);
    });

    it('Change depth calculates profile correctly', inject([DiveResults, ReloadDispatcher],
        (dive: DiveResults, dispatcher: ReloadDispatcher) => {
            let eventFired = false;
            dispatcher.depthChanged$.subscribe(() => eventFired = true );
            complexPage.durationInput(1).value = '5';
            complexPage.durationInput(1).dispatchEvent(new Event('input'));
            // in case of wrong binding, the algorithm ads segment with 0 duration
            expect(eventFired).toBeTruthy();
        }));

    describe('Rock bottom time', () => {
        const type = (value: string): HTMLInputElement => {
            const input = complexPage.debugElement('#rockBottomTime');
            input.value = value;
            input.dispatchEvent(new Event('input'));
            fixture.detectChanges();
            return input;
        };

        it('Shows time of the deepest point as placeholder by default', () => {
            const input = complexPage.debugElement('#rockBottomTime');
            expect(input.value).toBe('');
            expect(input.placeholder).toBe('00:12');
        });

        it('Typed time applies custom time', () => {
            type('00:07');
            expect(depths.rockBottomTime).toBe(420);
        });

        it('Typed time out of the dive is invalid and not applied', () => {
            const input = type('00:59');
            expect(input.classList).toContain('is-invalid');
            expect(depths.rockBottomTime).toBe(0);
        });

        it('Time out of dive after removing level is reported as invalid', () => {
            depths.addSegment();
            depths.rockBottomTime = 1320;
            depths.removeSegment(depths.levels[2]);
            expect(fixture.componentInstance.rockBottomInvalid).toBe(true);
        });

        it('Reset button returns default and clears the input', () => {
            const input = type('00:07');
            const reset = complexPage.debugElement('#rockBottomReset');
            expect(reset.getAttribute('title')).toBe('depthsComplex.rockBottomResetHint');
            reset.click();
            fixture.detectChanges();
            expect(depths.rockBottomTime).toBe(0);
            expect(input.value).toBe('');
        });

        it('Invalid rock bottom time does not block editing levels', () => {
            depths.addSegment();
            type('00:20');
            depths.removeSegment(depths.levels[2]);
            fixture.componentInstance.levelChanged(1);
            fixture.detectChanges();
            expect(complexPage.debugElement('#rockBottomTime').classList).toContain('is-invalid');

            complexPage.durationInput(1).value = '5';
            complexPage.durationInput(1).dispatchEvent(new Event('input'));
            expect(depths.levels[1].duration).toBe(5);
        });

        it('Shortening the dive below typed time reports it as invalid', () => {
            depths.addSegment();
            type('00:20');
            depths.removeSegment(depths.levels[2]);
            fixture.componentInstance.levelChanged(1);
            fixture.detectChanges();
            expect(complexPage.debugElement('#rockBottomTime').classList).toContain('is-invalid');
        });
    });

    describe('Levels enforce calculation', () => {
        it('Adds level to end of profile segments', () => {
            complexPage.addLevelButton.click();

            fixture.detectChanges();
            expect(depths.levels.length).toBe(3);
            expect(complexPage.removeButtons()).toBe(3);
        });

        it('Is removed from correct position', () => {
            complexPage.removeLevelButton(1).click();
            fixture.detectChanges();
            expect(depths.levels.length).toBe(1);
            expect(complexPage.removeButtons()).toBe(0);
        });
    });

    describe('Invalid form prevents calculation after', () => {
        it('wrong level enddepth', () => {
            const durationSpy = vi.spyOn(depths, 'levelChanged');

            complexPage.durationInput(1).value = 'aaa';
            complexPage.durationInput(1).dispatchEvent(new Event('input'));
            expect(durationSpy).not.toHaveBeenCalled();
        });

        it('wrong level duration', () => {
            const durationSpy = vi.spyOn(depths, 'levelChanged');

            complexPage.depthInput(1).value = 'aaa';
            complexPage.depthInput(1).dispatchEvent(new Event('input'));
            expect(durationSpy).not.toHaveBeenCalled();
        });
    });

    describe('Loaded plan with segment shorter than minimum duration', () => {
        beforeEach(() => {
            depths.segments[0].duration = 36; // seconds, e.g. descent to 15 m imported from simple dive url
            TestBed.inject(ReloadDispatcher).sendDepthsReloaded(depths);
            fixture.detectChanges();
        });

        it('marks the descent duration field invalid', () => {
            expect(complexPage.durationInput(0).classList).toContain('is-invalid');
        });

        it('shows the duration validation message', () => {
            const messages = fixture.debugElement.queryAll(By.css('small.text-danger'));
            expect(messages.length).toBe(1);
        });
    });

    describe('Modify dive menu', () => {
        let schedules: DiveSchedules;
        let originalDepth: number;
        let originalBottomTime: number;

        const clickItem = (id: string) => {
            complexPage.debugElement('#modifyMenu').click();
            fixture.detectChanges();
            complexPage.debugElement(id).click();
            fixture.detectChanges();
        };

        beforeEach(() => {
            schedules = TestBed.inject(DiveSchedules);
            originalDepth = depths.plannedDepthMeters;
            originalBottomTime = depths.segments[1].duration;
        });

        it('+5 m modifies current dive depth', () => {
            clickItem('#extendDepth');
            expect(schedules.length).toBe(1);
            expect(depths.plannedDepthMeters).toBe(originalDepth + 5);
            expect(depths.segments[1].duration).toBe(originalBottomTime);
        });

        it('+5 min modifies current dive duration', () => {
            clickItem('#extendDuration');
            expect(schedules.length).toBe(1);
            expect(depths.plannedDepthMeters).toBe(originalDepth);
            expect(depths.segments[1].duration).toBe(originalBottomTime + 300);
        });

        it('+5 min, +5 m modifies current dive depth and duration', () => {
            clickItem('#extendDepthAndDuration');
            expect(schedules.length).toBe(1);
            expect(depths.plannedDepthMeters).toBe(originalDepth + 5);
            expect(depths.segments[1].duration).toBe(originalBottomTime + 300);
        });

        it('Reloads the levels form', () => {
            clickItem('#extendDepth');
            expect(complexPage.depthInput(1).value).toBe(String(originalDepth + 5));
        });
    });
    it('header shows certification warning for depths', () => {
        const header = (fixture.nativeElement as HTMLElement).querySelector('app-card-header');
        expect(header?.querySelector('app-certification-warning[area="depths"][spaceAfter]')).not.toBeNull();
    });
});

describe('Depths Complex Component OnPush', () => {
    let fixture: ComponentFixture<DepthsComplexComponent>;

    const text = (): string | null => (fixture.nativeElement as HTMLElement).textContent;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            imports: [ReactiveFormsModule, DepthsComplexComponent],
            providers: planTestProviders
        });
        fixture = await renderOnPush(DepthsComplexComponent);
    });

    it('renders rock bottom time out of dive as invalid', async () => {
        const depths = TestBed.inject(DiveSchedules).selectedDepths;
        const input = (): HTMLInputElement => (fixture.nativeElement as HTMLElement).querySelector('#rockBottomTime') as HTMLInputElement;
        const message = (): Element | null => (fixture.nativeElement as HTMLElement).querySelector('#rockBottomInvalid');
        expect(input().classList).not.toContain('is-invalid');
        expect(message()).toBeNull();

        depths.addSegment();
        depths.rockBottomTime = 1320;
        depths.removeSegment(depths.levels[2]);
        await fixture.whenStable();

        expect(input().classList).toContain('is-invalid');
        expect(message()).not.toBeNull();
        // flows directly below the input group, absolute position would move it to the top of the row
        expect(message()?.previousElementSibling).toBe(input().parentElement);
        expect(message()?.classList).not.toContain('position-absolute');
    });

    it('renders gas of a tank changed in tanks', async () => {
        const tankLabel = (): string | undefined =>
            (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('[id^="tanks"]')?.value;
        expect(tankLabel()).not.toContain('EAN50');

        TestBed.inject(DiveSchedules).selectedTanks.tanks[0].o2 = 50;
        TestBed.inject(ReloadDispatcher).sendTankChanged();
        await fixture.whenStable();

        expect(tankLabel()).toContain('EAN50');
    });

    it('renders levels reloaded outside the component', async () => {
        const depths = TestBed.inject(DiveSchedules).selectedDepths;
        expect(text()).not.toContain('42 min');

        depths.levels[0].duration = 42;
        TestBed.inject(ReloadDispatcher).sendDepthsReloaded(depths);
        await fixture.whenStable();

        expect(text()).toContain('42 min');
    });

    it('renders levels of the dive selected outside the component', async () => {
        const rows = (): number => (fixture.nativeElement as HTMLElement).querySelectorAll('[id^="removeLevel"]').length;
        const before = rows();
        const schedules = TestBed.inject(DiveSchedules);
        const second = schedules.add();
        second.depths.addSegment();
        second.depths.addSegment();

        schedules.selected = second;
        await fixture.whenStable();

        expect(rows()).toBeGreaterThan(before);
    });

    it('reuses rows of the same count after the selected dive switched', async () => {
        const schedules = TestBed.inject(DiveSchedules);
        const second = schedules.add();
        while (second.depths.levels.length < schedules.dives[0].depths.levels.length) {
            second.depths.addSegment();
        }

        const durationInput = (): Element | null => (fixture.nativeElement as HTMLElement).querySelector('#durationItem-0');
        const firstRow = durationInput();
        schedules.selected = second;
        await fixture.whenStable();

        expect(durationInput()).toBe(firstRow);
    });
});
