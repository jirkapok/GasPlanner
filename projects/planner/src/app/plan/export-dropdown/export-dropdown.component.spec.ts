import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExportDropdownComponent } from './export-dropdown.component';
import { ExportService } from '../../shared/export.service';
import { provideTestTranslate } from '../../../testing/translate-testing.helpers';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

class ExportDropdownPage {
    constructor(private fixture: ComponentFixture<ExportDropdownComponent>) {}

    public get exportTextButton(): HTMLButtonElement {
        return this.fixture.debugElement.query(By.css('[data-testid="export-text"]'))
            .nativeElement as HTMLButtonElement;
    }

    public get exportPdfButton(): HTMLButtonElement {
        return this.fixture.debugElement.query(By.css('[data-testid="export-pdf"]'))
            .nativeElement as HTMLButtonElement;
    }

    public async openDropdown(): Promise<void> {
        const toggle = this.fixture.debugElement.query(By.css('[data-testid="dropdown-button"]'))
            .nativeElement as HTMLButtonElement;

        toggle.click();
        this.fixture.detectChanges();
        await this.fixture.whenStable();
        this.fixture.detectChanges();
    }
}

class ExportServiceMock implements Pick<ExportService, 'exportText' | 'exportPdf'> {
    public exportText = vi.fn();
    public exportPdf = vi.fn().mockResolvedValue(undefined);
}

describe('ExportDropdown', () => {
    let fixture: ComponentFixture<ExportDropdownComponent>;
    let exportMock: ExportServiceMock;
    let page: ExportDropdownPage;

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [ ExportDropdownComponent ],
            providers: [
                { provide: ExportService, useClass: ExportServiceMock },
                provideNoopAnimations(),  // MDB needs this for @fade.done
                provideTestTranslate()
            ]
        });

        fixture = TestBed.createComponent(ExportDropdownComponent);
        exportMock = TestBed.inject(ExportService) as unknown as ExportServiceMock;
        page = new ExportDropdownPage(fixture);
        fixture.detectChanges();
    });

    it('exports text', async () => {
        await page.openDropdown();
        page.exportTextButton.click();

        expect(exportMock.exportText).toHaveBeenCalledOnce();
    });

    it('export pdf', async () => {
        await page.openDropdown();
        page.exportPdfButton.click();

        expect(exportMock.exportPdf).toHaveBeenCalledOnce();
    });
});
