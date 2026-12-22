import { Inject, LOCALE_ID, Pipe, PipeTransform } from '@angular/core';
import { DateFormats } from '../shared/formaters';

@Pipe({
    name: 'duration'
})
export class DurationPipe implements PipeTransform {
    constructor(@Inject(LOCALE_ID) private locale: string) {}

    transform(value: number | undefined, maxValue: number): string {
        return DateFormats.formatDuration(value, maxValue, this.locale);
    }
}
