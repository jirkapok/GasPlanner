import { MockInstance } from 'vitest';
import { DecimalPipe } from '@angular/common';
import { DebugElement } from '@angular/core';
import { ComponentFixture, TestBed, inject } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { TanksSimpleComponent } from './tanks-simple.component';
import { OxygenDropDownComponent } from '../../controls/oxygen-dropdown/oxygen-dropdown.component';
import { OxygenComponent } from '../../controls/oxygen/oxygen.component';
import { InputControls } from '../../shared/inputcontrols';
import { PlannerService } from '../../shared/planner.service';
import { WorkersFactoryCommon } from '../../shared/serial.workers.factory';
import { UnitConversion } from '../../shared/UnitConversion';
import { ValidatorGroups } from '../../shared/ValidatorGroups';
import { ViewSwitchService } from '../../shared/viewSwitchService';
import { WayPointsService } from '../../shared/waypoints.service';
import { SubViewStorage } from '../../shared/subViewStorage';
import { ViewStates } from '../../shared/viewStates';
import { Preferences } from '../../shared/preferences';
import { PreferencesStore } from '../../shared/preferencesStore';
import { DiveSchedules } from '../../shared/dive.schedules';
import { ReloadDispatcher } from '../../shared/reloadDispatcher';
import { TankSizeComponent } from '../../controls/tank.size/tank.size.component';
import { MdbModalService } from 'mdb-angular-ui-kit/modal';
import { BrowserAnimationsModule, } from '@angular/platform-browser/animations';
import { LanguageService } from '../../shared/language.service';
import { provideTestTranslate } from '../../../testing/translate-testing.helpers';
import { renderOnPush } from '../../../testing/onPush.testing';
import { planTestProviders } from '../../../testing/plan.testing';
import { SettingsNormalizationService } from '../../shared/settings-normalization.service';
import { ApplicationSettingsService } from '../../shared/ApplicationSettings';
import { CertificationsService } from '../../shared/certifications.service';
import { GasLimit, GasNames } from 'scuba-physics';

export class SimpleTanksPage {
    constructor(private fixture: ComponentFixture<TanksSimpleComponent>) { }

    public get sizeInput(): HTMLInputElement {
        return this.fixture.debugElement.query(By.css('#tankSize')).nativeElement as HTMLInputElement;
    }

    public get startPressureInput(): HTMLInputElement {
        return this.fixture.debugElement.query(By.css('#startPressureFirstTank')).nativeElement as HTMLInputElement;
    }

    public get oxygenDebug(): DebugElement {
        return this.fixture.debugElement.query(By.css('#gasO2'));
    }

    public get oxygenInput(): HTMLInputElement {
        return this.oxygenDebug.nativeElement as HTMLInputElement;
    }

    public get btnBestMix(): HTMLLIElement {
        const dropDownButton = this.fixture.debugElement.query(By.css('#o2Menu')).nativeElement as HTMLButtonElement;
        dropDownButton.click();
        return this.fixture.debugElement.query(By.css('#btnBestMix')).nativeElement as HTMLLIElement;
    }
}

describe('Tanks Simple component', () => {
    let component: TanksSimpleComponent;
    let fixture: ComponentFixture<TanksSimpleComponent>;
    let simplePage: SimpleTanksPage;
    let dispatcherSpy: MockInstance<() => void>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            providers: [
                WorkersFactoryCommon, UnitConversion,
                PlannerService, InputControls, DiveSchedules,
                ValidatorGroups, PreferencesStore, Preferences,
                DecimalPipe, ViewSwitchService, WayPointsService,
                SubViewStorage, ViewStates, ReloadDispatcher,
                MdbModalService, LanguageService, provideTestTranslate(),
                ApplicationSettingsService, CertificationsService
            ],
            imports: [
                ReactiveFormsModule, TankSizeComponent,
                TanksSimpleComponent, OxygenComponent,
                OxygenDropDownComponent, BrowserAnimationsModule
            ]
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(TanksSimpleComponent);
        component = fixture.componentInstance;
        simplePage = new SimpleTanksPage(fixture);
        const dispatcher = TestBed.inject(ReloadDispatcher);
        dispatcherSpy = vi.spyOn(dispatcher, 'sendTankChanged')
            .mockImplementation(() => { });
    });

    it('Switch to simple view rebinds first tank', () => {
        const firstTank = component.firstTank;
        firstTank.startPressure = 210;
        firstTank.size = 24;

        fixture.detectChanges();
        expect(simplePage.startPressureInput.value).toBe('210');
        expect(simplePage.sizeInput.value).toBe('24');
    });

    it('Invalid change prevents calculate', () => {
        fixture.detectChanges();
        simplePage.sizeInput.value = 'aaa';
        simplePage.sizeInput.dispatchEvent(new Event('input'));
        expect(dispatcherSpy).not.toHaveBeenCalled();
    });

    describe('Valid change', () => {
        beforeEach(() => {
            fixture.detectChanges();
            simplePage.sizeInput.value = '12';
            simplePage.sizeInput.dispatchEvent(new Event('input'));
        });

        it('triggers calculate', () => {
            expect(dispatcherSpy).toHaveBeenCalledTimes(1);
        });

        it('doesn\'t break working pressure', () => {
            expect(component.firstTank.workingPressure).not.toBeNaN();
        });
    });

    describe('Size with more than one decimal', () => {
        beforeEach(() => {
            fixture.detectChanges();
            simplePage.sizeInput.value = '12.354';
            simplePage.sizeInput.dispatchEvent(new Event('input'));
        });

        it('stores size rounded to one decimal', () => {
            expect(component.firstTank.size).toBe(12.4);
        });

        it('shows rounded size after rebind', () => {
            const reopened = TestBed.createComponent(TanksSimpleComponent);
            reopened.detectChanges();
            expect(new SimpleTanksPage(reopened).sizeInput.value).toBe('12.4');
        });

        it('keeps rounded size when start pressure changes', () => {
            simplePage.startPressureInput.value = '150';
            simplePage.startPressureInput.dispatchEvent(new Event('input'));
            expect(component.firstTank.size).toBe(12.4);
        });
    });

    it('Assign best mix rebinds the control', () => {
        fixture.detectChanges();
        // can't call component.assignBestMix();, because it needs to be triggered by the dropdown
        simplePage.btnBestMix.click();
        fixture.detectChanges();
        const newO2 = simplePage.oxygenInput.value;
        expect(newO2).toBe('35');
        expect(component.firstTank.o2).toBe(35);
    });

    it('standard gas list follows certifications', inject([ApplicationSettingsService],
        (appSettings: ApplicationSettingsService) => {
            appSettings.certificationLimits = { gasLimit: GasLimit.airOnly };
            expect(component.standardGases).toEqual([GasNames.airName]);
        }));

    describe('Imperial units', () => {
        it('adjusts sac', inject([UnitConversion],
            (units: UnitConversion) => {
                units.imperialUnits = true;
                const sac = component.gasSac();
                expect(sac).toBeCloseTo(19.33837, 5);
            }));
    });
    it('header shows certification warning for tanks', () => {
        const header = (fixture.nativeElement as HTMLElement).querySelector('app-card-header');
        expect(header?.querySelector('app-certification-warning[area="tanks"]')).not.toBeNull();
    });
});

describe('Tanks Simple component OnPush', () => {
    it('renders standard gases of certifications changed outside the component', async () => {
        TestBed.configureTestingModule({
            providers: planTestProviders,
            imports: [ReactiveFormsModule, TanksSimpleComponent]
        });
        const fixture = await renderOnPush(TanksSimpleComponent);
        const element = fixture.nativeElement as HTMLElement;
        // the opened menu is moved to an overlay outside of the component
        const gasItems = (): string[] => Array.from(document.querySelectorAll('.dropdown-item'))
            .map(e => e.textContent?.trim() ?? '');
        (element.querySelector('#o2Menu') as HTMLButtonElement).click();
        await fixture.whenStable();
        expect(gasItems()).toContain('EAN32');

        TestBed.inject(ApplicationSettingsService).certificationLimits = { gasLimit: GasLimit.airOnly };
        await fixture.whenStable();

        expect(gasItems()).toContain(GasNames.airName);
        expect(gasItems()).not.toContain('EAN32');
    });


    it('renders tank of the dive selected outside the component', async () => {
        TestBed.configureTestingModule({
            providers: planTestProviders,
            imports: [ReactiveFormsModule, TanksSimpleComponent]
        });
        const fixture = await renderOnPush(TanksSimpleComponent);
        const text = (): string | null => (fixture.nativeElement as HTMLElement).textContent;
        expect(text()).not.toContain('EAN32');
        const schedules = TestBed.inject(DiveSchedules);
        const second = schedules.add();
        second.tanksService.firstTank.o2 = 32;

        schedules.selected = second;
        await fixture.whenStable();

        expect(text()).toContain('EAN32');
    });
});

describe('Tanks Simple component units switch', () => {
    // The view creates the work pressure control only in imperial units, so it is rendered again after the switch, as the app does
    it('renders tank size in new units after normalization', async () => {
        TestBed.configureTestingModule({
            providers: [...planTestProviders, SettingsNormalizationService],
            imports: [ReactiveFormsModule, TanksSimpleComponent]
        });
        const units = TestBed.inject(UnitConversion);
        const schedules = TestBed.inject(DiveSchedules);
        const metricSize = schedules.selectedTanks.firstTank.size;

        units.imperialUnits = true;
        TestBed.inject(SettingsNormalizationService).apply();
        const fixture = await renderOnPush(TanksSimpleComponent);

        const sizeInput = (fixture.nativeElement as HTMLElement).querySelector('#tankSize') as HTMLInputElement;
        const tank = schedules.selectedTanks.firstTank;
        expect(tank.workingPressure).toBeGreaterThan(0);
        expect(Number(sizeInput.value)).toBeCloseTo(tank.size, 1);
        expect(Number(sizeInput.value)).toBeGreaterThan(metricSize * 3);
    });
});
