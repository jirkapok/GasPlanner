import { Injectable } from '@angular/core';
import { Validators, ValidatorFn, AbstractControl, ValidationErrors, FormControl } from '@angular/forms';
import { RangeConstants, UnitConversion } from './UnitConversion';
import { DateFormats } from './formaters';
import { SchemaPath, validate } from '@angular/forms/signals';

/** Arrow function wrapper, because passing the static method reference breaks the unbound-method lint rule */
const required: ValidatorFn = (control: AbstractControl): ValidationErrors | null => Validators.required(control);

@Injectable()
export class ValidatorGroups {
    public static readonly minGradient = 10;
    public static readonly maxGradient = 120;

    constructor(private units: UnitConversion) {
    }

    public get nitroxOxygen(): ValidatorFn[] {
        return this.rangeFor(this.ranges.nitroxOxygen);
    }

    public get trimixOxygen(): ValidatorFn[] {
        return this.rangeFor(this.ranges.trimixOxygen);
    }

    public get trimixHe(): ValidatorFn[] {
        return this.rangeFor(this.ranges.tankHe);
    }

    public get ppO2(): ValidatorFn[] {
        return this.rangeFor(this.ranges.ppO2);
    }

    public get injectionRatio(): ValidatorFn[] {
        return this.rangeFor(this.ranges.injectionRatio);
    }

    public get metabolicO2(): ValidatorFn[] {
        return this.rangeFor(this.ranges.metabolicO2);
    }

    public get setpoint(): ValidatorFn[] {
        return this.rangeFor(this.ranges.setpoint);
    }

    public get o2Flow(): ValidatorFn[] {
        return this.rangeFor(this.ranges.o2Flow);
    }

    public get loopVolume(): ValidatorFn[] {
        return this.rangeFor(this.ranges.loopVolume);
    }

    public get setpointSwitchDepth(): ValidatorFn[] {
        return this.rangeFor(this.ranges.setpointSwitchDepth);
    }

    public get depth(): ValidatorFn[] {
        return this.rangeFor(this.ranges.depth);
    }

    /**
     * Special use case in complex view, where makes sense allow 0 m or 0 ft as minimum depth
     * to allow user custom ascent to the surface.
     */
    public get depthFromSurface(): ValidatorFn[] {
        return this.rangeFor([0, this.ranges.depth[1]]);
    }

    public get duration(): ValidatorFn[] {
        return this.rangeFor(this.ranges.duration);
    }

    public get tankConsumed(): ValidatorFn[] {
        return this.rangeFor(this.ranges.consumed);
    }

    public get tankSize(): ValidatorFn[] {
        return this.rangeFor(this.ranges.tankSize);
    }

    public get altitude(): ValidatorFn[] {
        return this.rangeFor(this.ranges.altitude);
    }

    public get gradients(): ValidatorFn[] {
        return this.rangeFor([ValidatorGroups.minGradient,ValidatorGroups.maxGradient]);
    }

    public get speed(): ValidatorFn[] {
        return this.rangeFor(this.ranges.speed);
    }

    public get lastStopDepth(): ValidatorFn[] {
        return this.rangeFor(this.ranges.lastStopDepth);
    }

    public get decoStopDistance(): ValidatorFn[] {
        return this.rangeFor(this.ranges.decoStopDistance);
    }

    /** Duration in minutes 1-100 */
    public get duration100(): ValidatorFn[] {
        return this.rangeFor([1,100]);
    }

    public get maxEnd(): ValidatorFn[] {
        return this.rangeFor(this.ranges.narcoticDepth);
    }

    /** Not required, empty means not checked. Dynamic, because units may change while the settings page is open */
    public get certificationDepth(): ValidatorFn[] {
        return [this.validateMinDepth(), this.validateMaxDepth()];
    }

    /** Not required, empty means not checked */
    public get certificationDecoTime(): ValidatorFn[] {
        return this.optionalRangeFor(this.ranges.decoTime);
    }

    // dynamic validation
    public get diverRmv(): ValidatorFn[] {
        return [required, this.validateMinRmv(), this.validateMaxRmv()];
    }

    // dynamic validation
    public get maxDensity(): ValidatorFn[] {
        return [required, this.validateMinDensity(), this.validateMaxDensity()];
    }

    // dynamic validation
    public get required(): ValidatorFn[] {
        return [required];
    }

    public get tankPressure(): ValidatorFn[] {
        return [required, this.validateMinPressure(), this.validateMaxPressure()];
    }

    private get ranges(): RangeConstants {
        return this.units.ranges;
    }

    public rangeFor(range: [number, number]): ValidatorFn[] {
        return [required, Validators.min(range[0]), Validators.max(range[1])];
    }

    public optionalRangeFor(range: [number, number]): ValidatorFn[] {
        return [Validators.min(range[0]), Validators.max(range[1])];
    }

    public surfaceInterval(): ValidatorFn {
        return (control: AbstractControl): ValidationErrors | null => {
            const field = control as FormControl<string | null>;
            const value = field?.value;
            const parsed = DateFormats.parseToShortTime(value);

            if(value !== null && (value.length === 0 || !parsed)) {
                return {
                    surfaceInterval: true
                };
            }

            return null;
        };
    }

    /**
     * Empty value means the default (deepest point), custom time as HH:MM has to be within the dive.
     * @param maxTime End of the user defined segments in seconds, evaluated at each validation.
     */
    public rockBottomTime(maxTime: () => number): ValidatorFn {
        return (control: AbstractControl): ValidationErrors | null => {
            const value = (control as FormControl<string | null>)?.value;
            if (!value) {
                return null;
            }

            const parsed = DateFormats.parseToShortTime(value);
            if (parsed === null || parsed > maxTime()) {
                return { rockBottomTime: true };
            }

            return null;
        };
    }

    /** Has to be 0-24 hours */
    public restInterval(path: SchemaPath<string>): void {
        validate(path, ({ value }) => {
            const parsed = DateFormats.parseToShortTime(value());
            const twentyFourHours = 60 * 60 * 24;

            if (typeof parsed !== 'number' || parsed < 0 || parsed > twentyFourHours) {
                return { kind: 'restInterval' };
            }

            return null;
        });
    }

    /**
     * Form group validator: eCCR descent setpoint can't be higher than the bottom setpoint.
     * Sets the descentAboveBottom error on the group.
     */
    public descentNotAboveBottom(descentControl: string, bottomControl: string): ValidatorFn {
        return (group: AbstractControl): ValidationErrors | null => {
            const descent = Number(group.get(descentControl)?.value);
            const bottom = Number(group.get(bottomControl)?.value);
            return descent > bottom ? { descentAboveBottom: true } : null;
        };
    }

    // only these methods needs direct access to the range without component reload
    private validateMinDepth(): ValidatorFn {
        return (control: AbstractControl): ValidationErrors | null => Validators.min(this.ranges.depth[0])(control);
    }

    private validateMaxDepth(): ValidatorFn {
        return (control: AbstractControl): ValidationErrors | null => Validators.max(this.ranges.depth[1])(control);
    }

    private validateMinRmv(): ValidatorFn {
        return (control: AbstractControl): ValidationErrors | null => Validators.min(this.ranges.diverRmv[0])(control);
    }

    private validateMaxRmv(): ValidatorFn {
        return (control: AbstractControl): ValidationErrors | null => Validators.max(this.ranges.diverRmv[1])(control);
    }

    private validateMinDensity(): ValidatorFn {
        return (control: AbstractControl): ValidationErrors | null => Validators.min(this.ranges.maxDensity[0])(control);
    }

    private validateMaxDensity(): ValidatorFn {
        return (control: AbstractControl): ValidationErrors | null => Validators.max(this.ranges.maxDensity[1])(control);
    }

    private validateMinPressure(): ValidatorFn {
        return (control: AbstractControl): ValidationErrors | null => Validators.min(this.ranges.tankPressure[0])(control);
    }

    private validateMaxPressure(): ValidatorFn {
        return (control: AbstractControl): ValidationErrors | null => Validators.max(this.ranges.tankPressure[1])(control);
    }
}
