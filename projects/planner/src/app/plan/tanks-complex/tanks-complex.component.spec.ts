import { MockInstance } from 'vitest';
import { DecimalPipe } from '@angular/common';
import { ComponentFixture, TestBed, inject } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { GasLimit, StandardGases, TankTemplate } from 'scuba-physics';
import { ChangeDetectorRef, DebugElement } from '@angular/core';
import _ from 'lodash';
import { OxygenDropDownComponent } from '../../controls/oxygen-dropdown/oxygen-dropdown.component';
import { OxygenComponent } from '../../controls/oxygen/oxygen.component';
import { InputControls } from '../../shared/inputcontrols';
import { PlannerService } from '../../shared/planner.service';
import { WorkersFactoryCommon } from '../../shared/serial.workers.factory';
import { UnitConversion } from '../../shared/UnitConversion';
import { ValidatorGroups } from '../../shared/ValidatorGroups';
import { ViewSwitchService } from '../../shared/viewSwitchService';
import { TanksComplexComponent } from './tanks-complex.component';
import { WayPointsService } from '../../shared/waypoints.service';
import { ViewStates } from '../../shared/viewStates';
import { Preferences } from '../../shared/preferences';
import { PreferencesStore } from '../../shared/preferencesStore';
import { SubViewStorage } from '../../shared/subViewStorage';
import { DiveSchedules } from '../../shared/dive.schedules';
import { ReloadDispatcher } from '../../shared/reloadDispatcher';
import { MdbModalService } from 'mdb-angular-ui-kit/modal';
import { provideAnimations } from '@angular/platform-browser/animations';
import { LanguageService } from '../../shared/language.service';
import { provideTestTranslate } from '../../../testing/translate-testing.helpers';
import { renderOnPush } from '../../../testing/onPush.testing';
import { planTestProviders } from '../../../testing/plan.testing';
import { ApplicationSettingsService } from '../../shared/ApplicationSettings';
import { CertificationsService } from '../../shared/certifications.service';

export class ComplexTanksPage {
    constructor(private fixture: ComponentFixture<TanksComplexComponent>) { }

    public sizeInput(index: number): HTMLInputElement {
        const id = `#sizeItemB-${index} input`; // we check on large display only
        return this.htmlElement(id);
    }

    public pressureInput(index: number): HTMLInputElement {
        const id = `#pressureItem-${index}`;
        return this.htmlElement(id);
    }

    public o2Input(index: number): HTMLInputElement {
        const id = `#o2Item-${index}`;
        const o2DropDown = this.debugElement(id);
        return o2DropDown.query(By.css('input')).nativeElement as HTMLInputElement;
    }

    public heInput(index: number): HTMLInputElement {
        const id = `#heItem-${index}`;
        return this.htmlElement(id);
    }

    public removeButtons(): number {
        const idPrefix = '[id^="removeTank"]';
        const found = this.fixture.debugElement.queryAll(By.css(idPrefix));
        return found.length;
    }

    public applyGasButton(index: number, text: string): HTMLLinkElement {
        const dropDownButton = this.fixture.debugElement.query(By.css('#o2Menu')).nativeElement as HTMLButtonElement;
        dropDownButton.click();

        const allButtons = this.fixture.debugElement.queryAll(By.css('.dropdown-item'));
        const button = _(allButtons)
            .filter(de => (<HTMLElement>de.nativeElement).innerText === text)
            .head()?.nativeElement as HTMLLinkElement;
        return button;
    }

    private htmlElement(id: string): HTMLInputElement {
        const found = this.debugElement(id);
        return found.nativeElement as HTMLInputElement;
    }
    private debugElement(id: string): DebugElement {
        const found = this.fixture.debugElement.query(By.css(id));
        return found;
    }
}

describe('Tanks Complex component', () => {
    let component: TanksComplexComponent;
    let fixture: ComponentFixture<TanksComplexComponent>;
    let complexPage: ComplexTanksPage;
    let dispatcherSpy: MockInstance<() => void>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            providers: [
                WorkersFactoryCommon, UnitConversion,
                PlannerService, InputControls,
                ValidatorGroups, DecimalPipe, ViewSwitchService,
                WayPointsService, SubViewStorage, ViewStates,
                Preferences, PreferencesStore, DiveSchedules,
                ReloadDispatcher, MdbModalService,
                provideAnimations(), LanguageService, provideTestTranslate(),
                ApplicationSettingsService, CertificationsService
            ],
            imports: [
                ReactiveFormsModule, TanksComplexComponent,
                OxygenDropDownComponent, OxygenComponent,
            ]
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(TanksComplexComponent);
        component = fixture.componentInstance;
        complexPage = new ComplexTanksPage(fixture);
        const dispatcher = TestBed.inject(ReloadDispatcher);
        dispatcherSpy = vi.spyOn(dispatcher, 'sendTankChanged')
            .mockImplementation(() => { });
    });

    it('Switch to complex view rebinds all tanks', inject([DiveSchedules],
        (schedules: DiveSchedules) => {
            const tanksService = schedules.selected.tanksService;
            tanksService.addTank();
            const secondTank = tanksService.tanks[1];
            secondTank.startPressure = 150;
            secondTank.size = 20;
            secondTank.o2 = 25;
            secondTank.he = 31;
            fixture.detectChanges();
            expect(complexPage.sizeInput(1).value).toBe('20');
            expect(complexPage.pressureInput(1).value).toBe('150');
            expect(complexPage.o2Input(1).value).toBe('25');
            expect(complexPage.heInput(1).value).toBe('31');
        }));

    it('Adds tank', () => {
        fixture.detectChanges();
        component.addTank();
        fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
        fixture.detectChanges();
        expect(component.tanks.length).toBe(2);
        expect(complexPage.removeButtons()).toBe(1);
    });

    it('Removes tank', () => {
        fixture.detectChanges();
        component.addTank();
        component.addTank();
        component.addTank();
        component.removeTank(3);
        fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
        fixture.detectChanges();

        expect(component.tanks.length).toBe(3);
        expect(complexPage.removeButtons()).toBe(2);
    });

    it('Checkbox disables unused tank', () => {
        fixture.detectChanges();
        component.addTank();
        fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
        fixture.detectChanges();
        const checkbox = fixture.debugElement.query(By.css('#tankEnabled-1')).nativeElement as HTMLInputElement;
        checkbox.click();

        expect(component.tanks[1].enabled).toBe(false);
    });

    it('First tank checkbox is disabled', () => {
        fixture.detectChanges();
        const checkbox = fixture.debugElement.query(By.css('#tankEnabled-0')).nativeElement as HTMLInputElement;
        expect(checkbox.disabled).toBe(true);
    });

    it('Enabled checkbox is in the row right behind the tank id', () => {
        fixture.detectChanges();
        const checkbox = fixture.debugElement.query(By.css('#tankEnabled-0')).nativeElement as HTMLInputElement;
        const idCell = checkbox.parentElement as HTMLElement;
        expect(checkbox.closest('.form-check')).toBeNull();
        expect(idCell.textContent?.trim()).toBe('1.');
        expect(checkbox.previousSibling?.textContent?.trim()).toBe('1.');
    });

    it('Mobile header is ordered as id, checkbox, label and buttons', () => {
        fixture.detectChanges();
        const checkbox = fixture.debugElement.query(By.css('#tankEnabledB-0')).nativeElement as HTMLInputElement;
        const idPart = checkbox.parentElement as HTMLElement;
        const button = idPart.parentElement as HTMLElement;
        expect(idPart.classList).toContain('order-first');
        expect(idPart.textContent?.trim()).toBe('1.');
        // the header text follows the id and does not repeat it
        expect(button.firstChild?.textContent?.trim().startsWith('Air/')).toBe(true);
    });

    it('Mobile header id follows renumbering after a tank is removed', () => {
        fixture.detectChanges();
        component.addTank();
        component.addTank();
        fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
        fixture.detectChanges();

        component.removeTank(0);
        fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
        fixture.detectChanges();

        const checkbox = fixture.debugElement.query(By.css('#tankEnabledB-1')).nativeElement as HTMLInputElement;
        expect(checkbox.parentElement?.textContent?.trim()).toBe('2.');
    });

    it('Mobile remove button fills the rest of the header, so it stays at its end', () => {
        fixture.detectChanges();
        component.addTank();
        fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
        fixture.detectChanges();

        const checkbox = fixture.debugElement.query(By.css('#tankEnabledB-1')).nativeElement as HTMLInputElement;
        const button = (checkbox.parentElement as HTMLElement).parentElement as HTMLElement;
        const buttons = Array.from(button.querySelectorAll('button')).filter(b => b.querySelector('fa-icon'));
        const removeHolder = buttons[0].parentElement as HTMLElement;
        expect(removeHolder.classList).toContain('flex-grow-1');
        expect(removeHolder.classList).toContain('justify-content-end');
    });

    describe('Disabled tank', () => {
        beforeEach(() => {
            fixture.detectChanges();
            component.addTank();
            fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
            fixture.detectChanges();
            const checkbox = fixture.debugElement.query(By.css('#tankEnabled-1')).nativeElement as HTMLInputElement;
            checkbox.click();
            fixture.detectChanges();
        });

        it('Has disabled inputs', () => {
            expect(complexPage.sizeInput(1).disabled).toBe(true);
            expect(complexPage.pressureInput(1).disabled).toBe(true);
            expect(complexPage.o2Input(1).disabled).toBe(true);
            expect(complexPage.heInput(1).disabled).toBe(true);
            const sizeMenu = fixture.debugElement.query(By.css('#sizeItemB-1 #sizeMenu')).nativeElement as HTMLButtonElement;
            expect(sizeMenu.disabled).toBe(true);
        });

        it('Row is marked as excluded', () => {
            const row = fixture.debugElement.query(By.css('#tankRow-1')).nativeElement as HTMLElement;
            expect(row.classList).toContain('opacity-50');
        });

        it('Mobile header is marked as excluded', () => {
            const items = fixture.debugElement.queryAll(By.css('mdb-accordion-item'));
            const header = (items[1].nativeElement as HTMLElement).textContent;
            expect(header).toContain('tanksComplex.excluded');
        });

        it('Enabled again has editable inputs', () => {
            const checkbox = fixture.debugElement.query(By.css('#tankEnabled-1')).nativeElement as HTMLInputElement;
            checkbox.click();
            fixture.detectChanges();
            expect(complexPage.pressureInput(1).disabled).toBe(false);
            expect(complexPage.heInput(1).disabled).toBe(false);
        });
    });

    it('Invalid change in complex mode prevents calculate', () => {
        fixture.detectChanges();
        complexPage.sizeInput(0).value = 'aaa';
        complexPage.sizeInput(0).dispatchEvent(new Event('input'));

        expect(dispatcherSpy).not.toHaveBeenCalled();
    });

    describe('Valid change', () => {
        beforeEach(() => {
            fixture.detectChanges();
            complexPage.sizeInput(0).value = '24';
            complexPage.sizeInput(0).dispatchEvent(new Event('input'));
        });

        it('triggers calculate', () => {
            expect(dispatcherSpy).toHaveBeenCalledTimes(1);
        });

        it('doesn\'t break working pressure', () => {
            expect(component.tanks[0].workingPressure).not.toBeNaN();
        });
    });

    describe('Size with more than one decimal', () => {
        beforeEach(() => {
            fixture.detectChanges();
            complexPage.sizeInput(0).value = '12.354';
            complexPage.sizeInput(0).dispatchEvent(new Event('input'));
        });

        it('stores size rounded to one decimal', () => {
            expect(component.tanks[0].size).toBe(12.4);
        });

        it('shows rounded size after rebind', () => {
            const reopened = TestBed.createComponent(TanksComplexComponent);
            reopened.detectChanges();
            expect(new ComplexTanksPage(reopened).sizeInput(0).value).toBe('12.4');
        });

        it('keeps rounded size when start pressure changes', () => {
            complexPage.pressureInput(0).value = '150';
            complexPage.pressureInput(0).dispatchEvent(new Event('input'));
            expect(component.tanks[0].size).toBe(12.4);
        });
    });

    it('Assign gas name tank rebinds new o2 value', () => {
        fixture.detectChanges();
        const applyEan36 = complexPage.applyGasButton(0, 'EAN36');
        applyEan36.click();
        fixture.detectChanges();
        expect(complexPage.o2Input(0).value).toBe('36');
    });

    it('Assign gas name tank rebinds new He value', () => {
        fixture.detectChanges();
        const apply1845 = complexPage.applyGasButton(0, 'Trimix 18/45');
        apply1845.click();
        fixture.detectChanges();
        expect(complexPage.heInput(0).value).toBe('45');
    });

    it('He field affects O2 field tank is reloaded', () => {
        fixture.detectChanges();
        const applyOxygen = complexPage.applyGasButton(0, 'Oxygen');
        applyOxygen.click();

        complexPage.heInput(0).value = '70';
        complexPage.heInput(0).dispatchEvent(new Event('input'));

        expect(complexPage.o2Input(0).value).toBe('30');
    });

    describe('He edited together with O2', () => {
        const editHe = (newHe: string): void => {
            complexPage.heInput(0).value = newHe;
            complexPage.heInput(0).dispatchEvent(new Event('input'));
        };

        it('removing He from 21/35 stores Air', inject([DiveSchedules], (schedules: DiveSchedules) => {
            const firstTank = schedules.selectedTanks.firstTank;
            firstTank.he = 35;
            firstTank.o2 = 21;
            fixture.detectChanges();

            editHe('0');

            expect(firstTank.tank.gas.compositionEquals(StandardGases.air)).toBeTruthy();
        }));

        it('adding He to Air keeps 21 % O2', inject([DiveSchedules], (schedules: DiveSchedules) => {
            const firstTank = schedules.selectedTanks.firstTank;
            fixture.detectChanges();

            editHe('35');

            expect(firstTank.tank.gas.fO2).toBeCloseTo(0.21, 3);
            expect(firstTank.tank.gas.fHe).toBeCloseTo(0.35, 3);
        }));
    });

    describe('Certifications hide helium', () => {
        const heInputs = (): number => fixture.debugElement.queryAll(By.css('[id^="heItem-"]')).length;
        /** desktop layout is rendered as the last one */
        const o2Cell = (): HTMLElement => {
            const dropDowns = fixture.debugElement.queryAll(By.css('#o2Item-0'));
            return (dropDowns[dropDowns.length - 1].nativeElement as HTMLElement).parentElement as HTMLElement;
        };

        it('He inputs shown without gas limit', () => {
            fixture.detectChanges();
            expect(heInputs()).toBeGreaterThan(0);
            expect(o2Cell().classList).toContain('col-4');
        });

        it('He inputs hidden for nitrox gas limit', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                appSettings.certificationLimits = { gasLimit: GasLimit.nitroxMax40 };
                fixture.detectChanges();
                expect(heInputs()).toBe(0);
            }));

        it('O2 column takes space of hidden He column', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                appSettings.certificationLimits = { gasLimit: GasLimit.nitroxMax40 };
                fixture.detectChanges();
                expect(o2Cell().classList).toContain('col-6');
            }));

        it('O2 below 21 % stays valid when He inputs are hidden', inject([ApplicationSettingsService, DiveSchedules],
            (appSettings: ApplicationSettingsService, schedules: DiveSchedules) => {
                appSettings.certificationLimits = { gasLimit: GasLimit.nitroxMax40 };
                fixture.detectChanges();
                complexPage.o2Input(0).value = '19';
                complexPage.o2Input(0).dispatchEvent(new Event('input'));
                expect(schedules.selectedTanks.firstTank.o2).toBe(19);
            }));

        it('He inputs stay visible when a tank already has helium', inject([ApplicationSettingsService, DiveSchedules],
            (appSettings: ApplicationSettingsService, schedules: DiveSchedules) => {
                schedules.selectedTanks.firstTank.he = 35;
                appSettings.certificationLimits = { gasLimit: GasLimit.airOnly };
                fixture.detectChanges();
                expect(heInputs()).toBeGreaterThan(0);
            }));
    });

    it('Standard gases follow certifications', inject([ApplicationSettingsService],
        (appSettings: ApplicationSettingsService) => {
            appSettings.certificationLimits = { gasLimit: GasLimit.nitroxMax40 };
            fixture.detectChanges();
            (fixture.debugElement.query(By.css('#o2Menu')).nativeElement as HTMLButtonElement).click();
            fixture.detectChanges();
            const gasItems = fixture.debugElement.queryAll(By.css('.dropdown-item'))
                .map(e => (e.nativeElement as HTMLElement).textContent?.trim());
            expect(gasItems).toContain('EAN32');
            expect(gasItems).not.toContain('EAN50');
            expect(gasItems).not.toContain('Trimix 18/45');
        }));

    describe('Rebreather not allowed by certification limits', () => {
        const dropdown = (): HTMLButtonElement | null => (fixture.nativeElement as HTMLElement).querySelector('#circuitType');
        /** dropdown items are rendered only after the dropdown is opened */
        const circuitItems = (): string[] => {
            dropdown()?.click();
            fixture.detectChanges();
            return Array.from(document.querySelectorAll('[id^="circuit"]')).map(e => e.id).filter(id => id !== 'circuitType');
        };

        it('all circuit types without limits', () => {
            fixture.detectChanges();
            expect(circuitItems()).toEqual(['circuitOc', 'circuitPscr', 'circuitMccr', 'circuitEccr']);
        });

        it('circuit dropdown hidden for open circuit dive', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                appSettings.certificationLimits = { ccrAllowed: false };
                fixture.detectChanges();
                expect(dropdown()).toBeNull();
            }));

        it('rebreather dive offers only its circuit and open circuit', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                fixture.detectChanges();
                component.useMccr();
                appSettings.certificationLimits = { ccrAllowed: false };
                fixture.detectChanges();
                expect(circuitItems()).toEqual(['circuitOc', 'circuitMccr']);
            }));
    });

    it('Assign tank template rebinds new size and working pressure', () => {
        fixture.detectChanges();

        const template: TankTemplate = {
            name: 'irrelevant',
            size: 30,
            workingPressure: 100
        };
        component.assignTankTemplate(0, template);
        fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
        fixture.detectChanges();
        expect(complexPage.sizeInput(0).value).toBe('30');
    });
    it('header shows certification warning for tanks', () => {
        const header = (fixture.nativeElement as HTMLElement).querySelector('app-card-header');
        expect(header?.querySelector('app-certification-warning[area="tanks"][spaceAfter]')).not.toBeNull();
    });
});

describe('Tanks Complex component OnPush', () => {
    let fixture: ComponentFixture<TanksComplexComponent>;

    const element = (): HTMLElement => fixture.nativeElement as HTMLElement;
    const tankRows = (): number => element().querySelectorAll('app-gaslabel').length;

    beforeEach(async () => {
        TestBed.configureTestingModule({
            providers: planTestProviders,
            imports: [ReactiveFormsModule, TanksComplexComponent]
        });
        fixture = await renderOnPush(TanksComplexComponent);
    });

    it('renders tanks of the dive selected outside the component', async () => {
        const before = tankRows();
        const schedules = TestBed.inject(DiveSchedules);
        const second = schedules.add();
        second.tanksService.addTank();

        schedules.selected = second;
        await fixture.whenStable();

        expect(tankRows()).toBeGreaterThan(before);
    });

    it('renders gas label of maximum ppO2 changed outside the component', async () => {
        const label = (): string | null | undefined => element().querySelector('app-gaslabel')?.textContent;
        const before = label();

        TestBed.inject(DiveSchedules).selectedOptions.maxPpO2 = 1.6;
        TestBed.inject(ReloadDispatcher).sendOptionsChanged();
        await fixture.whenStable();

        expect(label()).not.toEqual(before);
    });

    it('hides He inputs after certifications changed outside the component', async () => {
        const heInputs = (): number => element().querySelectorAll('[id^="heItem-"]').length;
        expect(heInputs()).toBeGreaterThan(0);

        TestBed.inject(ApplicationSettingsService).certificationLimits = { gasLimit: GasLimit.nitroxMax40 };
        await fixture.whenStable();

        expect(heInputs()).toBe(0);
    });

    it('shows He inputs after a tank got helium outside the component', async () => {
        const heInputs = (): number => element().querySelectorAll('[id^="heItem-"]').length;
        TestBed.inject(ApplicationSettingsService).certificationLimits = { gasLimit: GasLimit.nitroxMax40 };
        await fixture.whenStable();

        TestBed.inject(DiveSchedules).selectedTanks.firstTank.he = 35;
        await fixture.whenStable();

        expect(heInputs()).toBeGreaterThan(0);
    });

    it('renders MOD after diver options changed outside Angular events', async () => {
        const label = (): string | null | undefined => element().querySelector('app-gaslabel')?.textContent;
        const before = label();

        TestBed.inject(DiveSchedules).selectedOptions.diverOptions.maxPpO2 = 1.2;
        await fixture.whenStable();

        expect(label()).not.toEqual(before);
    });
});
