import { MockInstance } from 'vitest';
import { DecimalPipe } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { InputControls } from '../../shared/inputcontrols';
import { OptionsService } from '../../shared/options.service';
import { UnitConversion } from '../../shared/UnitConversion';
import { ValidatorGroups } from '../../shared/ValidatorGroups';
import { OxygenDropDownComponent } from './oxygen-dropdown.component';
import { StandardGases } from 'scuba-physics';
import { provideTestTranslate } from '../../../testing/translate-testing.helpers';
import { renderOnPush } from '../../../testing/onPush.testing';

describe('Oxygen DropDown component', () => {
    let component: OxygenDropDownComponent;
    let fixture: ComponentFixture<OxygenDropDownComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            providers: [UnitConversion,
                InputControls, DecimalPipe,
                ValidatorGroups, OptionsService,
                provideTestTranslate()
            ],
            imports: [RouterTestingModule.withRoutes([]), ReactiveFormsModule, OxygenDropDownComponent]
        })
            .compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(OxygenDropDownComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    describe('Standard gases', () => {
        describe('Trixmix', () => {
            beforeEach(() => {
                fixture.detectChanges();
                component.showTrimixGases = true;
            });

            it('Shows all gases', () => {
                expect(component.standardGases.length).toEqual(13);
            });

            it('Shows extended range for oxygen content', () => {
                expect(component.o2Ranges).toEqual([1, 100]);
            });

            it('Shows trimix oxygen range label', () => {
                expect(component.o2RangeLabel).toEqual('1 - 100 %');
            });
        });

        describe('Nitrox', () => {
            beforeEach(() => {
                fixture.detectChanges();
                component.showTrimixGases = false;
            });

            it('Shows only nitrox gases', () => {
                expect(component.standardGases.length).toEqual(6);
            });

            it('Shows extended range for nitrox oxygen content', () => {
                expect(component.o2Ranges).toEqual([21, 100]);
            });

            it('Shows nitrox oxygen range label', () => {
                expect(component.o2RangeLabel).toEqual('21 - 100 %');
            });
        });
    });

    describe('Provided gas names', () => {
        it('uses provided gas names instead of defaults', () => {
            component.gasNames = ['Air', 'EAN32'];
            expect(component.standardGases).toEqual(['Air', 'EAN32']);
        });

        it('defaults to nitrox names without gas names', () => {
            component.gasNames = undefined;
            component.showTrimixGases = false;
            expect(component.standardGases).toEqual(StandardGases.nitroxNames());
        });
    });

    describe('Apply Standard gas', () => {
        let emitSpy: MockInstance<(value?: string) => void>;

        beforeEach(() => {
            fixture.detectChanges();
            emitSpy = vi.spyOn(component.standardGasApplied, 'emit').mockImplementation(() => {});
            component.assignStandardGas('Oxygen');
        });

        it('Aplies template', () => {
            expect(component.tank.o2).toEqual(100);
        });

        it('Fires event', () => {
            expect(emitSpy).toHaveBeenCalledExactlyOnceWith('Oxygen');
        });
    });
});

describe('Oxygen DropDown component OnPush', () => {
    it('renders invalid state after parent patched form outside Angular events', async () => {
        TestBed.configureTestingModule({
            providers: [UnitConversion, InputControls, DecimalPipe, ValidatorGroups, OptionsService, provideTestTranslate()],
            imports: [RouterTestingModule.withRoutes([]), ReactiveFormsModule, OxygenDropDownComponent]
        });
        const fixture = await renderOnPush(OxygenDropDownComponent);
        const control = fixture.componentInstance.nitroxForm.get('o2');

        control?.markAsDirty();
        control?.setValue(-1000);
        await fixture.whenStable();

        expect((fixture.nativeElement as HTMLElement).querySelector('.is-invalid')).not.toBeNull();
    });
});
