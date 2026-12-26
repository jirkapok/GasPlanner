import { DecimalPipe } from '@angular/common';
import { ComponentFixture, inject, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { DiveOptionsComponent } from './diveoptions.component';
import { InputControls } from '../../shared/inputcontrols';
import { PlannerService } from '../../shared/planner.service';
import { WorkersFactoryCommon } from '../../shared/serial.workers.factory';
import { UnitConversion } from '../../shared/UnitConversion';
import { ValidatorGroups } from '../../shared/ValidatorGroups';
import { ViewSwitchService } from '../../shared/viewSwitchService';
import { WayPointsService } from '../../shared/waypoints.service';
import { ViewStates } from '../../shared/viewStates';
import { SubViewStorage } from '../../shared/subViewStorage';
import { Preferences } from '../../shared/preferences';
import { PreferencesStore } from '../../shared/preferencesStore';
import { DiveSchedules } from '../../shared/dive.schedules';
import { ReloadDispatcher } from '../../shared/reloadDispatcher';
import { ApplicationSettingsService } from '../../shared/ApplicationSettings';
import { MdbModalService } from 'mdb-angular-ui-kit/modal';
import { OptionsService } from '../../shared/options.service';
import { provideTestTranslate } from '../../../testing/translate-testing.helpers';
import { renderOnPush } from '../../../testing/onPush.testing';
import { planTestProviders } from '../../../testing/plan.testing';
import { CnsLimits, Diver, Options, ReserveStrategy } from 'scuba-physics';
import { LanguageService } from '../../shared/language.service';

describe('Dive options component', () => {
    let component: DiveOptionsComponent;
    let fixture: ComponentFixture<DiveOptionsComponent>;
    let schedules: DiveSchedules;
    let reloadDispatcher: ReloadDispatcher;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ReactiveFormsModule, DiveOptionsComponent],
            providers: [
                WorkersFactoryCommon, DecimalPipe,
                InputControls, DiveSchedules,
                ValidatorGroups, PlannerService,
                UnitConversion, ReloadDispatcher,
                ViewSwitchService, WayPointsService,
                ViewStates, SubViewStorage,
                Preferences, PreferencesStore,
                ApplicationSettingsService,
                MdbModalService, OptionsService,
                provideTestTranslate(), LanguageService
            ]
        }).compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(DiveOptionsComponent);
        component = fixture.componentInstance;
        schedules = TestBed.inject(DiveSchedules);
        reloadDispatcher = TestBed.inject(ReloadDispatcher);

        component.ngOnInit();
        fixture.detectChanges();
    });

    it('Set complex calls wiew switch', inject([ViewSwitchService], (viewSwitch: ViewSwitchService) => {
        const spy = vi.spyOn(viewSwitch, 'isComplex', 'set');
        fixture.detectChanges();
        component.isComplex = false;
        expect(spy).toHaveBeenCalledWith(false);
    }
    ));

    describe('View switch saves preferences', () => {
        it('Switch to complex view saves preferences', inject([PreferencesStore], (preferences: PreferencesStore) => {
            const saveSpy = vi.spyOn(preferences, 'save').mockImplementation(() => {});
            component.isComplex = true;
            expect(saveSpy).toHaveBeenCalledWith();
        }));

        it('Switch to simple view saves preferences', inject([PreferencesStore], (preferences: PreferencesStore) => {
            component.isComplex = true;
            const saveSpy = vi.spyOn(preferences, 'save').mockImplementation(() => {});
            component.isComplex = false;
            expect(saveSpy).toHaveBeenCalledWith();
        }));
    });

    it('should call switchAirBreaks on selectedOptions', () => {
        const switchSpy = vi.spyOn(schedules.selectedOptions, 'switchAirBreaks').mockImplementation(() => {});
        const dispatchSpy = vi.spyOn(TestBed.inject(ReloadDispatcher),'sendOptionsChanged').mockImplementation(() => {});

        component.switchAirBreaks();

        expect(switchSpy).toHaveBeenCalledWith();
        expect(dispatchSpy).toHaveBeenCalledWith();
    });

    it('should call useRecreational on selectedOptions and notify scheduler', () => {
        const recSpy = vi.spyOn(schedules.selectedOptions, 'useRecreational').mockImplementation(() => {});
        const dispatchSpy = vi.spyOn(TestBed.inject(ReloadDispatcher), 'sendOptionsChanged').mockImplementation(() => {});

        component.useRecreational();

        expect(recSpy).toHaveBeenCalledWith();
        expect(dispatchSpy).toHaveBeenCalledWith();
    });

    it('should call useRecommended on selectedOptions and notify scheduler', () => {
        const recoSpy = vi.spyOn(schedules.selectedOptions, 'useRecommended').mockImplementation(() => {});
        const dispatchSpy = vi.spyOn(TestBed.inject(ReloadDispatcher), 'sendOptionsChanged').mockImplementation(() => {});

        component.useRecommended();

        expect(recoSpy).toHaveBeenCalledWith();
        expect(dispatchSpy).toHaveBeenCalledWith();
    });

    it('should propagate new value of decoStopDistance to OptionsService and fire recalculate trigger', () => {
        const dispatcherSpy = vi.spyOn(reloadDispatcher, 'sendOptionsChanged').mockImplementation(() => {});

        const form = component.optionsForm;
        form.controls.decoStopDistance.setValue(5);
        component.applyOptions();

        expect(schedules.selectedOptions.decoStopDistance).toBe(5);
        expect(dispatcherSpy).toHaveBeenCalledWith();
    });

    it('applies air break durations through OptionsService', () => {
        const options = schedules.selectedOptions;
        const oxygenSpy = vi.spyOn(options, 'airBreakOxygenDuration', 'set');
        const bottomGasSpy = vi.spyOn(options, 'airBreakBottomGasDuration', 'set');

        const form = component.optionsForm;
        form.controls.maxOxygenDuration.setValue(12);
        form.controls.backGasDuration.setValue(6);
        component.applyOptions();

        expect(oxygenSpy).toHaveBeenCalledWith(12);
        expect(bottomGasSpy).toHaveBeenCalledWith(6);
    });

    describe('Reserve strategy', () => {
        const strategySelect = (): HTMLSelectElement =>
            (fixture.nativeElement as HTMLElement).querySelector<HTMLSelectElement>('#reserveStrategy') as HTMLSelectElement;

        const select = (strategy: ReserveStrategy): void => {
            const element = strategySelect();
            element.value = element.options[strategy - 1].value;
            element.dispatchEvent(new Event('change'));
            fixture.detectChanges();
        };

        it('Offers all usable, half and thirds in simple view', inject([ViewSwitchService],
            (viewSwitch: ViewSwitchService) => {
                viewSwitch.isComplex = false;
                fixture.detectChanges();
                expect(strategySelect().options.length).toBe(3);
            }));

        it('Offers the strategies in complex view', inject([ViewSwitchService], (viewSwitch: ViewSwitchService) => {
            viewSwitch.isComplex = true;
            fixture.detectChanges();
            expect(strategySelect().options.length).toBe(3);
        }));

        it('Selected strategy is applied to selected dive options and fires recalculate trigger', () => {
            const dispatcherSpy = vi.spyOn(reloadDispatcher, 'sendOptionsChanged').mockImplementation(() => {});

            select(ReserveStrategy.third);

            expect(schedules.selectedOptions.getOptions().reserveStrategy).toEqual(ReserveStrategy.third);
            expect(dispatcherSpy).toHaveBeenCalledWith();
        });

        it('Shows strategy of other selected dive', () => {
            schedules.selectedOptions.reserveStrategy = ReserveStrategy.third;
            reloadDispatcher.sendOptionsReloaded(schedules.selectedOptions);
            fixture.detectChanges();

            expect(component.optionsForm.getRawValue().reserveStrategy).toEqual(ReserveStrategy.third);
        });
    });

    describe('CNS limits', () => {
        it('should call useCnsRevised2025 on selectedOptions and fire recalculate trigger', () => {
            const dispatcherSpy = vi.spyOn(reloadDispatcher, 'sendOptionsChanged').mockImplementation(() => {});

            component.useCnsRevised2025();

            expect(schedules.selectedOptions.getOptions().cnsLimits).toEqual(CnsLimits.revised2025);
            expect(dispatcherSpy).toHaveBeenCalledWith();
        });

        it('should call useCnsNoaa on selectedOptions and fire recalculate trigger', () => {
            schedules.selectedOptions.useCnsRevised2025();
            const dispatcherSpy = vi.spyOn(reloadDispatcher, 'sendOptionsChanged').mockImplementation(() => {});

            component.useCnsNoaa();

            expect(schedules.selectedOptions.getOptions().cnsLimits).toEqual(CnsLimits.noaa);
            expect(dispatcherSpy).toHaveBeenCalledWith();
        });

        it('shows selected CNS limits in complex view', inject([ViewSwitchService], (viewSwitch: ViewSwitchService) => {
            fixture.destroy();
            viewSwitch.isComplex = true;
            schedules.selectedOptions.useCnsRevised2025();
            const complexFixture = TestBed.createComponent(DiveOptionsComponent);
            complexFixture.componentInstance.ngOnInit();
            complexFixture.detectChanges();

            const element = complexFixture.nativeElement as HTMLElement;
            const input = element.querySelector<HTMLInputElement>('#cnsLimits');
            expect(input?.value).toEqual('diveOptions.cnsLimitsRevised2025');
        }));

        it('hides CNS limits in simple view', inject([ViewSwitchService], (viewSwitch: ViewSwitchService) => {
            viewSwitch.isComplex = false;
            fixture.detectChanges();

            const element = fixture.nativeElement as HTMLElement;
            expect(element.querySelector('#cnsLimits')).toBeNull();
        }));
    });
});


describe('DiveOptionsComponent OnPush', () => {
    it('renders gradients reloaded outside the component', async () => {
        TestBed.configureTestingModule({
            imports: [ReactiveFormsModule, DiveOptionsComponent],
            providers: planTestProviders
        });
        const fixture = await renderOnPush(DiveOptionsComponent);
        const conservatism = (): string | undefined =>
            (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#gfLowField')?.value;
        const before = conservatism();
        const options = TestBed.inject(DiveSchedules).selectedOptions;

        options.gfLow = 0.2;
        options.gfHigh = 0.7;
        TestBed.inject(ReloadDispatcher).sendOptionsReloaded(options);
        await fixture.whenStable();

        expect(conservatism()).not.toEqual(before);
    });

    it('renders air breaks reloaded outside the component', async () => {
        TestBed.configureTestingModule({
            imports: [ReactiveFormsModule, DiveOptionsComponent],
            providers: planTestProviders
        });
        TestBed.inject(ViewSwitchService).isComplex = true;
        const fixture = await renderOnPush(DiveOptionsComponent);
        const element = fixture.nativeElement as HTMLElement;
        const enabled = (): boolean | undefined => element.querySelector<HTMLInputElement>('#enableAirBreaks')?.checked;
        const oxygen = (): string | undefined => element.querySelector<HTMLInputElement>('#maxOxygenDuration')?.value;
        const loaded = new Options();
        loaded.airBreaks.enabled = true;
        loaded.airBreaks.oxygenDuration = 7;

        TestBed.inject(DiveSchedules).selectedOptions.loadFrom(loaded, new Diver());
        await fixture.whenStable();

        expect(enabled()).toBe(true);
        expect(oxygen()).toBe('7');
    });

    it('renders CNS limits changed outside the component', async () => {
        TestBed.configureTestingModule({
            imports: [ReactiveFormsModule, DiveOptionsComponent],
            providers: planTestProviders
        });
        TestBed.inject(ViewSwitchService).isComplex = true;
        const fixture = await renderOnPush(DiveOptionsComponent);
        const cnsLimits = (): string | undefined =>
            (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#cnsLimits')?.value;

        TestBed.inject(DiveSchedules).selectedOptions.useCnsRevised2025();
        await fixture.whenStable();

        expect(cnsLimits()).toBe('diveOptions.cnsLimitsRevised2025');
    });
});
