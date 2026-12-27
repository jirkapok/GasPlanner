import { DecimalPipe } from '@angular/common';
import { ComponentFixture, inject, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { By } from '@angular/platform-browser';
import { InputControls } from '../shared/inputcontrols';
import { OptionsService } from '../shared/options.service';
import { SettingsNormalizationService } from '../shared/settings-normalization.service';
import { UnitConversion } from '../shared/UnitConversion';
import { ValidatorGroups } from '../shared/ValidatorGroups';
import { AppSettingsComponent } from './app-settings.component';
import { SubViewStorage } from '../shared/subViewStorage';
import { ReloadDispatcher } from '../shared/reloadDispatcher';
import { DiveSchedules } from '../shared/dive.schedules';
import { MdbModalService } from 'mdb-angular-ui-kit/modal';
import { CardHeaderComponent } from '../card-header/card-header.component';
import { LanguageService } from '../shared/language.service';
import { provideTestTranslate } from '../../testing/translate-testing.helpers';
import { ApplicationSettingsService } from '../shared/ApplicationSettings';
import { ViewStates } from '../shared/viewStates';
import { PreferencesStore } from '../shared/preferencesStore';
import { Preferences } from '../shared/preferences';
import { ViewSwitchService } from '../shared/viewSwitchService';
import { CertificationsService } from '../shared/certifications.service';
import { PlannerService } from '../shared/planner.service';
import { WorkersFactoryCommon } from '../shared/serial.workers.factory';
import { DelayedScheduleService } from '../shared/delayedSchedule.service';
import { CertificationCatalog, GasLimit } from 'scuba-physics';

export class AppSettingsPage {
    constructor(private fixture: ComponentFixture<AppSettingsComponent>) { }

    public get imperialRadio(): HTMLInputElement {
        return this.fixture.debugElement.query(By.css('#imperialRadio')).nativeElement as HTMLInputElement;
    }

    public get metricRadio(): HTMLInputElement {
        return this.fixture.debugElement.query(By.css('#metricRadio')).nativeElement as HTMLInputElement;
    }

    public get useButton(): HTMLButtonElement {
        return this.fixture.debugElement.query(By.css('#useButton')).nativeElement as HTMLButtonElement;
    }

    public get resetToDefault(): HTMLButtonElement {
        return this.fixture.debugElement.query(By.css('#resetToDefault')).nativeElement as HTMLButtonElement;
    }

    public get maxDensityInput(): HTMLInputElement {
        return this.fixture.debugElement.query(By.css('[formControlName="maxDensity"]')).nativeElement as HTMLInputElement;
    }

    public get primaryReserveInput(): HTMLInputElement {
        return this.fixture.debugElement.query(By.css('[formControlName="primaryTankReserve"]')).nativeElement as HTMLInputElement;

    }

    public get stageReserveInput(): HTMLInputElement {
        return this.fixture.debugElement.query(By.css('[formControlName="stageTankReserve"]')).nativeElement as HTMLInputElement;

    }

    public get hideBeyondSwitch(): HTMLInputElement {
        return this.fixture.debugElement.query(By.css('#hideBeyondCertifications')).nativeElement as HTMLInputElement;
    }

    public get certificationName(): HTMLInputElement {
        return this.byId<HTMLInputElement>('certificationName');
    }

    public get useCertification(): HTMLButtonElement {
        return this.byId<HTMLButtonElement>('useCertification');
    }

    public get maxDepthInput(): HTMLInputElement {
        return this.byId<HTMLInputElement>('certMaxDepth');
    }

    public get maxDecoTimeInput(): HTMLInputElement {
        return this.byId<HTMLInputElement>('certMaxDecoTime');
    }

    public get gasLimitInput(): HTMLInputElement {
        return this.byId<HTMLInputElement>('certGasLimit');
    }

    public get ccrAllowedSwitch(): HTMLInputElement {
        return this.byId<HTMLInputElement>('certCcrAllowed');
    }

    public setInputValue(input: HTMLInputElement, value: number | string): void {
        input.value = String(value);
        input.dispatchEvent(new Event('input'));
        this.fixture.detectChanges();
    }

    /** the opened menu is moved to an overlay outside of the component */
    public certificationItems(): HTMLElement[] {
        if (!document.querySelector('[id^="certItem"]')) {
            this.byId<HTMLButtonElement>('certificationMenu').click();
            this.fixture.detectChanges();
        }
        return Array.from(document.querySelectorAll<HTMLElement>('[id^="certItem"]'));
    }

    public selectCertification(name: string): void {
        const item = this.certificationItems().find(i => i.textContent?.trim() === name);
        item?.click();
        this.fixture.detectChanges();
    }

    public detectChanges(): void {
        this.fixture.detectChanges();
    }

    public messageOf(input: HTMLInputElement): string {
        return input.nextElementSibling?.textContent ?? '';
    }

    private byId<T extends HTMLElement>(id: string): T {
        return this.fixture.debugElement.query(By.css('#' + id)).nativeElement as T;
    }
}

describe('App settings component', () => {
    let component: AppSettingsComponent;
    let fixture: ComponentFixture<AppSettingsComponent>;
    let page: AppSettingsPage;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            declarations: [],
            imports: [
                ReactiveFormsModule, AppSettingsComponent,
                CardHeaderComponent
            ],
            providers: [
                MdbModalService, DiveSchedules,
                UnitConversion, ReloadDispatcher,
                LanguageService, provideTestTranslate(),
                DecimalPipe, InputControls, ValidatorGroups,
                SettingsNormalizationService, ApplicationSettingsService,
                SubViewStorage, ViewStates,
                PreferencesStore, Preferences,
                ViewSwitchService, CertificationsService,
                PlannerService, WorkersFactoryCommon,
                DelayedScheduleService, provideNoopAnimations()
            ]
        }).compileComponents();
    });

    describe('Ignored issues', () => {
        beforeEach(() => {
            component.settingsForm.patchValue({
                icdIgnored: true,
                densityIgnored: true,
                noDecoIgnored: true,
                missingAirBreak: true
            });
            component.use();
        });

        it('Are applied to shared application settings', () => {
            const appSettings = TestBed.inject(ApplicationSettingsService);
            expect(appSettings.icdIgnored).toBeTruthy();
            expect(appSettings.densityIgnored).toBeTruthy();
            expect(appSettings.noDecoIgnored).toBeTruthy();
            expect(appSettings.missingAirBreakIgnored).toBeTruthy();
        });

        it('Are restored when returning to the page', () => {
            const reopened = TestBed.createComponent(AppSettingsComponent);
            reopened.detectChanges();
            const restored = reopened.componentInstance.settingsForm.getRawValue();
            expect(restored.icdIgnored).toBeTruthy();
            expect(restored.densityIgnored).toBeTruthy();
            expect(restored.noDecoIgnored).toBeTruthy();
            expect(restored.missingAirBreak).toBeTruthy();
        });
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(AppSettingsComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
        page = new AppSettingsPage(fixture);
    });

    describe('Imperial units', () => {
        let options: OptionsService;

        beforeEach(() => {
            page.imperialRadio.click();
            component.use();
            const schedules = TestBed.inject(DiveSchedules);
            options = schedules.selected.optionsService;
        });

        it('Converts Gas density', () => {
            expect(component.appSettings.maxGasDensity).toBeCloseTo(0.35584, 4);
        });

        it('Rounds END', () => {
            expect(options.maxEND).toBeCloseTo(98, 4);
        });

        it('Applies units change', inject([UnitConversion],
            (units: UnitConversion) => {
                expect(units.imperialUnits).toBeTruthy();
            }));

        it('Should use stepping precision 0.0001 after increasing max density by one step', () => {
            page.maxDensityInput.stepUp(1);
            fixture.detectChanges();

            expect(page.maxDensityInput.value).toBeCloseTo(0.3559, 4);
        });
    });

    describe('Metric units', () => {
        beforeEach(() => {
            page.metricRadio.click();
            component.use();
        });

        it('Should set Max Gas density after switch to metric units', () => {
            expect(component.appSettings.maxGasDensity).toBeCloseTo(5.7, 1);

        });

        it('Should return to default values of max density after changing values', () => {

            page.setInputValue(page.maxDensityInput, 4.5);
            page.setInputValue(page.primaryReserveInput, 29);
            page.setInputValue(page.stageReserveInput, 19);


            page.useButton.click();
            fixture.detectChanges();

            page.resetToDefault.click();
            fixture.detectChanges();

            expect(page.maxDensityInput.value).toBeCloseTo(component.appSettings.defaultMaxGasDensity, 1);
            expect(page.primaryReserveInput.value).toBeCloseTo(component.appSettings.defaultPrimaryTankReserve, 1);
            expect(page.stageReserveInput.value).toBeCloseTo(20,1);

        });

        it('Should use stepping precision 0,1 after increasing max density by one step', () => {
            page.maxDensityInput.stepUp(1);
            fixture.detectChanges();

            expect(page.maxDensityInput.value).toBeCloseTo(5.8, 1);

        });
    });

    describe('Certifications', () => {
        /** Settings are loaded into the form only when the page is opened */
        const reopen = (): AppSettingsPage => {
            const reopened = TestBed.createComponent(AppSettingsComponent);
            reopened.detectChanges();
            return new AppSettingsPage(reopened);
        };

        it('use applies hide switch', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                page.hideBeyondSwitch.click();
                page.useButton.click();
                expect(appSettings.hideBeyondCertifications).toBe(false);
            }));

        it('reset to default enables hide switch', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                appSettings.hideBeyondCertifications = false;
                const reopened = reopen();
                reopened.resetToDefault.click();
                reopened.useButton.click();
                expect(appSettings.hideBeyondCertifications).toBe(true);
            }));

        describe('Limits', () => {
            const tec40 = { maxDepth: 40, maxDecoTime: 900, gasLimit: GasLimit.normoxicTrimix, ccrAllowed: false };
            let appSettings: ApplicationSettingsService;

            beforeEach(() => {
                appSettings = TestBed.inject(ApplicationSettingsService);
            });

            it('shows no disclaimer', () => {
                const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
                expect(text).not.toContain('settings.certificationsDisclaimer');
            });

            it('use certification button is placed after the dropdown', () => {
                const button = page.useCertification;
                const dropdown = page.certificationName.closest('[mdbDropdown]');
                expect(dropdown?.contains(button)).toBe(false);
                expect(dropdown?.nextElementSibling).toBe(button);
            });

            it('empty max depth and deco time show no limit placeholder', () => {
                expect(page.maxDepthInput.placeholder).toBe('gasLimit.noLimit');
                expect(page.maxDecoTimeInput.placeholder).toBe('gasLimit.noLimit');
            });

            it('shows no limit certification by default', () => {
                expect(page.certificationName.value).toBe('');
                expect(page.certificationName.placeholder).toBe('settings.selectCertification');
                expect(page.certificationName.readOnly).toBe(false);
            });

            it('shows certification placeholder without focus', () => {
                const placeholder = getComputedStyle(page.certificationName, '::placeholder');
                expect(placeholder.opacity).toBe('1');
            });

            it('certification search has the same border and background as other dropdowns', () => {
                const styleOf = (input: HTMLInputElement) => {
                    const style = getComputedStyle(input);
                    return [style.borderTopWidth, style.borderTopStyle, style.borderTopColor,
                        style.borderTopLeftRadius, style.backgroundColor, style.boxShadow];
                };
                expect(styleOf(page.certificationName)).toEqual(styleOf(page.gasLimitInput));
            });

            describe('Search', () => {
                const shownNames = (): (string | undefined)[] => Array.from(document.querySelectorAll<HTMLElement>('[id^="certItem"]'))
                    .map(i => i.textContent?.trim());

                it('typing opens the menu with matching certifications only', () => {
                    page.setInputValue(page.certificationName, 'tec 40');
                    expect(shownNames()).toEqual(['PADI Tec 40']);
                });

                it('no matching certification shows no entries', () => {
                    page.setInputValue(page.certificationName, 'xyz');
                    expect(shownNames()).toEqual([]);
                });

                it('selected certification is shown in the search box and applied', () => {
                    page.setInputValue(page.certificationName, 'tec 40');
                    document.querySelector<HTMLElement>('[id^="certItem"]')?.click();
                    page.detectChanges();
                    page.useCertification.click();
                    page.detectChanges();

                    expect(page.certificationName.value).toBe('PADI Tec 40');
                    expect(page.maxDepthInput.value).toBe('40');
                });

                it('typed text without selection can not be applied', () => {
                    page.setInputValue(page.certificationName, 'tec');
                    expect(page.useCertification.disabled).toBe(true);
                });

                it('selecting no limit clears the search box', () => {
                    page.selectCertification('PADI Tec 40');
                    page.setInputValue(page.certificationName, '');
                    page.selectCertification('gasLimit.noLimit');
                    expect(page.certificationName.value).toBe('');
                    expect(page.useCertification.disabled).toBe(false);
                });
            });

            it('lists no limit first, then all catalog certifications', () => {
                const names = page.certificationItems().map(i => i.textContent?.trim());
                const expected = ['gasLimit.noLimit', ...CertificationCatalog.all.map(c => c.name)];
                expect(names).toEqual(expected);
            });

            it('opened certification menu scrolls to reach all certifications', () => {
                page.certificationItems();
                const menu = document.querySelector('#certItemNone')?.parentElement as HTMLElement;
                const style = getComputedStyle(menu);
                expect(style.overflowY).toBe('auto');
                expect(style.maxHeight).not.toBe('none');
                expect(menu.scrollHeight).toBeGreaterThan(menu.clientHeight);
            });

            it('selected certification changes only the dropdown', () => {
                page.selectCertification('PADI Tec 40');
                expect(page.certificationName.value).toBe('PADI Tec 40');
                expect(page.maxDepthInput.value).toBe('');
                expect(appSettings.certificationLimits).toEqual({});
            });

            it('use certification fills the limits fields only', () => {
                page.selectCertification('PADI Tec 40');
                page.useCertification.click();
                fixture.detectChanges();

                expect(page.maxDepthInput.value).toBe('40');
                expect(page.maxDecoTimeInput.value).toBe('15');
                expect(page.gasLimitInput.value).toBe('gasLimit.normoxicTrimix');
                expect(page.ccrAllowedSwitch.checked).toBe(false);
                expect(appSettings.certificationLimits).toEqual({});
            });

            it('use button stores the certification limits', () => {
                page.selectCertification('PADI Tec 40');
                page.useCertification.click();
                page.useButton.click();
                expect(appSettings.certificationLimits).toEqual(tec40);
            });

            it('no limit certification clears the limits', () => {
                appSettings.certificationLimits = tec40;
                const reopened = reopen();
                reopened.selectCertification('gasLimit.noLimit');
                reopened.useCertification.click();
                reopened.useButton.click();

                expect(reopened.maxDepthInput.value).toBe('');
                expect(reopened.ccrAllowedSwitch.checked).toBe(true);
                expect(appSettings.certificationLimits).toEqual({ ccrAllowed: true });
            });

            it('loads the stored limits', () => {
                appSettings.certificationLimits = tec40;
                const reopened = reopen();
                expect(reopened.maxDepthInput.value).toBe('40');
                expect(reopened.maxDecoTimeInput.value).toBe('15');
                expect(reopened.gasLimitInput.value).toBe('gasLimit.normoxicTrimix');
                expect(reopened.ccrAllowedSwitch.checked).toBe(false);
            });

            it('max depth out of range is invalid', () => {
                page.setInputValue(page.maxDepthInput, 400);
                expect(page.maxDepthInput.classList).toContain('is-invalid');
                expect(page.messageOf(page.maxDepthInput)).toContain('validation.needsNumber');
            });

            it('empty max depth is valid', () => {
                page.setInputValue(page.maxDepthInput, 400);
                page.setInputValue(page.maxDepthInput, '');
                expect(page.maxDepthInput.classList).not.toContain('is-invalid');
            });

            it('negative max depth is invalid', () => {
                page.setInputValue(page.maxDepthInput, -1);
                expect(page.maxDepthInput.classList).toContain('is-invalid');
            });

            it('max depth at range maximum is valid', () => {
                page.setInputValue(page.maxDepthInput, 350);
                expect(page.maxDepthInput.classList).not.toContain('is-invalid');
            });

            it('positive deco time is valid', () => {
                page.setInputValue(page.maxDecoTimeInput, 15);
                expect(page.maxDecoTimeInput.classList).not.toContain('is-invalid');
            });

            it('negative deco time is invalid', () => {
                page.setInputValue(page.maxDecoTimeInput, -1);
                expect(page.maxDecoTimeInput.classList).toContain('is-invalid');
                expect(page.messageOf(page.maxDecoTimeInput)).toContain('validation.needsNumber');
            });

            it('zero deco time is valid and stored', () => {
                page.setInputValue(page.maxDecoTimeInput, 0);
                page.useButton.click();
                expect(page.maxDecoTimeInput.classList).not.toContain('is-invalid');
                expect(appSettings.certificationLimits.maxDecoTime).toBe(0);
            });

            it('use keeps unchanged limits not rounded', () => {
                const stored = { maxDepth: 18.5, maxDecoTime: 24, ccrAllowed: true };
                appSettings.certificationLimits = stored;
                const reopened = reopen();
                reopened.useButton.click();
                expect(appSettings.certificationLimits).toEqual(stored);
            });

            it('changed limit field stores all limits from the form', () => {
                appSettings.certificationLimits = { maxDepth: 18.5 };
                const reopened = reopen();
                reopened.setInputValue(reopened.maxDecoTimeInput, 10);
                reopened.useButton.click();
                expect(appSettings.certificationLimits).toEqual({ maxDepth: 19, maxDecoTime: 600, ccrAllowed: true });
            });

            it('reset to default clears limits and certification', () => {
                appSettings.certificationLimits = tec40;
                const reopened = reopen();
                reopened.selectCertification('PADI Tec 40');
                reopened.resetToDefault.click();
                reopened.detectChanges();

                expect(reopened.certificationName.value).toBe('');
                expect(reopened.maxDepthInput.value).toBe('');
                expect(reopened.maxDecoTimeInput.value).toBe('');
                expect(reopened.gasLimitInput.value).toBe('gasLimit.noLimit');
                expect(reopened.ccrAllowedSwitch.checked).toBe(true);
            });

            describe('Imperial units', () => {
                it('shows stored max depth in feet', inject([UnitConversion], (units: UnitConversion) => {
                    appSettings.certificationLimits = { maxDepth: 30 };
                    units.imperialUnits = true;
                    expect(reopen().maxDepthInput.value).toBe('98');
                }));

                it('switching units converts the max depth', () => {
                    page.setInputValue(page.maxDepthInput, 30);
                    page.imperialRadio.click();
                    page.useButton.click();
                    fixture.detectChanges();

                    expect(appSettings.certificationLimits.maxDepth).toBe(30);
                    expect(page.maxDepthInput.value).toBe('98');
                });

                it('use in feet keeps unchanged limits', inject([UnitConversion], (units: UnitConversion) => {
                    appSettings.certificationLimits = { maxDepth: 30 };
                    units.imperialUnits = true;
                    const reopened = reopen();
                    reopened.useButton.click();
                    expect(appSettings.certificationLimits).toEqual({ maxDepth: 30 });
                }));

                it('max depth above feet range is invalid', () => {
                    page.imperialRadio.click();
                    page.useButton.click();
                    page.setInputValue(page.maxDepthInput, 1200);
                    expect(page.maxDepthInput.classList).toContain('is-invalid');
                });

                it('validates max depth in feet', () => {
                    page.imperialRadio.click();
                    page.useButton.click();
                    page.setInputValue(page.maxDepthInput, 400);
                    expect(page.maxDepthInput.classList).not.toContain('is-invalid');
                });
            });
        });

        describe('Recalculation', () => {
            beforeEach(() => {
                vi.useFakeTimers();
            });

            afterEach(() => {
                vi.useRealTimers();
            });

            it('use recalculates the warning of all dives', inject(
                [ApplicationSettingsService, DelayedScheduleService, DiveSchedules],
                (appSettings: ApplicationSettingsService, scheduler: DelayedScheduleService, schedules: DiveSchedules) => {
                    const dive = schedules.selected.diveResult;
                    appSettings.certificationLimits = { maxDepth: 18 };
                    scheduler.startScheduling();
                    vi.runAllTimers();
                    expect(dive.hasCertificationViolations).toBe(true);

                    appSettings.certificationLimits = {};
                    const reopened = reopen();
                    reopened.useButton.click();
                    vi.runAllTimers();

                    expect(dive.hasCertificationViolations).toBe(false);
                }));
        });
    });
});
