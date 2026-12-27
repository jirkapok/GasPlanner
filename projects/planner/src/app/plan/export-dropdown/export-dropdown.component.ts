import { Component, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { MdbDropdownModule } from 'mdb-angular-ui-kit/dropdown';
import { ExportService } from '../../shared/export.service';

@Component({
    selector: 'app-export-dropdown',
    templateUrl: './export-dropdown.component.html',
    styleUrls: ['./export-dropdown.component.scss'],
    imports: [MdbDropdownModule, TranslatePipe]
})
export class ExportDropdownComponent {
    private export = inject(ExportService);

    /** Styles that will be applied to the dropdown trigger button. */
    public buttonClass = input('dropdown-item dropdown-toggle');

    protected exportText(): void {
        this.export.exportText();
    }

    protected async exportPdf(): Promise<void> {
        await this.export.exportPdf();
    }
}
