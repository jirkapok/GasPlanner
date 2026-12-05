import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { By } from '@angular/platform-browser';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MainMenuComponent } from './mainmenu.component';
import { ManagedDiveSchedules } from '../shared/managedDiveSchedules';
import { ShareDiveService } from '../shared/ShareDiveService';
import { PreferencesStore } from '../shared/preferencesStore';
import { LanguageService } from '../shared/language.service';
import { Urls } from '../shared/navigation.service';
import { provideTestTranslate } from '../../testing/translate-testing.helpers';
import { LayoutService } from '../shared/layout.service';
import { createSpyObj } from '../../testing/spy-testing.helpers';
import { renderOnPush } from '../../testing/onPush.testing';
import { Mocked } from 'vitest';
import { signal } from '@angular/core';
import { UddfExportService } from '../shared/uddf/uddf-export.service';
import { UddfImportReport, UddfImportService } from '../shared/uddf/uddf-import.service';

class UddfExportStub {
    public canExport = true;
    public canExportAll = false;
    public downloadSelected = vi.fn(() => Promise.resolve());
    public downloadAll = vi.fn(() => Promise.resolve());
}

class UddfImportStub {
    public readonly reportState = signal<UddfImportReport | undefined>(undefined);
    public importFile = vi.fn<(file: File) => Promise<UddfImportReport>>(() => Promise.resolve({ imported: 0, skipped: [], warnings: [] }));
    public hideReport = vi.fn(() => this.reportState.set(undefined));

    public get report(): UddfImportReport | undefined {
        return this.reportState();
    }
}

describe('Main menu component', () => {
    let fixture: ComponentFixture<MainMenuComponent>;
    let schedules: Mocked<ManagedDiveSchedules>;
    let uddfExport: UddfExportStub;
    let uddfImport: UddfImportStub;

    const clickItem = (id: string) => {
        const toggle = fixture.debugElement.query(By.css('#dive')).nativeElement as HTMLElement;
        toggle.click();
        fixture.detectChanges();
        const item = fixture.debugElement.query(By.css(id)).nativeElement as HTMLElement;
        item.click();
    };

    beforeEach(async () => {
        schedules = createSpyObj<ManagedDiveSchedules>(
            ['cloneSelected', 'cloneSelectedDeeper', 'cloneSelectedLonger', 'cloneSelectedDeeperAndLonger']);
        uddfExport = new UddfExportStub();
        uddfImport = new UddfImportStub();

        await TestBed.configureTestingModule({
            imports: [MainMenuComponent],
            providers: [
                provideRouter([]),
                provideTestTranslate(), provideNoopAnimations(),
                LanguageService,
                LayoutService,
                Urls,
                { provide: ManagedDiveSchedules, useValue: schedules },
                { provide: ShareDiveService, useValue: createSpyObj<ShareDiveService>(['sharePlan']) },
                { provide: PreferencesStore, useValue: createSpyObj<PreferencesStore>(['save']) },
                { provide: UddfExportService, useValue: uddfExport },
                { provide: UddfImportService, useValue: uddfImport }
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(MainMenuComponent);
        // the dive menu is shown only in planner
        await TestBed.inject(Router).navigateByUrl('/');
        fixture.detectChanges();
    });

    it('sets LayoutService\'s mainMenuHeight correctly', () => {
        const layout = TestBed.inject(LayoutService);

        const componentHeight = (fixture.nativeElement as HTMLElement).getBoundingClientRect().height;

        expect(layout.mainMenuHeight).toBe(componentHeight);
    });

    describe('Dive menu', () => {
        it('+5 m clones deeper dive', () => {
            clickItem('#menuCloneDeeper');
            expect(schedules.cloneSelectedDeeper.mock.calls).toHaveLength(1);
        });

        it('+5 min clones longer dive', () => {
            clickItem('#menuCloneLonger');
            expect(schedules.cloneSelectedLonger.mock.calls).toHaveLength(1);
        });

        it('+5 min, +5 m clones deeper and longer dive', () => {
            clickItem('#menuCloneDeeperAndLonger');
            expect(schedules.cloneSelectedDeeperAndLonger.mock.calls).toHaveLength(1);
        });

        it('exports selected dive to UDDF', () => {
            clickItem('#menuExportUddf');
            expect(uddfExport.downloadSelected).toHaveBeenCalledTimes(1);
        });

        it('export of all dives is hidden for one dive', () => {
            const toggle = fixture.debugElement.query(By.css('#dive')).nativeElement as HTMLElement;
            toggle.click();
            fixture.detectChanges();
            expect(fixture.debugElement.query(By.css('#menuExportAllUddf'))).toBeNull();
        });

        it('exports all dives to UDDF', () => {
            uddfExport.canExportAll = true;
            fixture.componentRef.changeDetectorRef.markForCheck();
            clickItem('#menuExportAllUddf');
            expect(uddfExport.downloadAll).toHaveBeenCalledTimes(1);
        });

        it('export is disabled for not calculated dive', () => {
            uddfExport.canExport = false;
            fixture.componentRef.changeDetectorRef.markForCheck();
            clickItem('#menuExportUddf');
            expect(uddfExport.downloadSelected).not.toHaveBeenCalled();
        });

        it('imports selected file', () => {
            const input = fixture.debugElement.query(By.css('#uddfFileInput')).nativeElement as HTMLInputElement;
            const file = new File(['<uddf/>'], 'dive.uddf');
            const transfer = new DataTransfer();
            transfer.items.add(file);
            input.files = transfer.files;
            input.dispatchEvent(new Event('change'));
            expect(uddfImport.importFile).toHaveBeenCalledWith(file);
        });
    });

    describe('UDDF import report', () => {
        const toast = (): HTMLElement | null => (fixture.nativeElement as HTMLElement).querySelector('#uddfImportToast');

        it('is hidden without report', () => {
            expect(toast()).toBeNull();
        });

        it('shows imported dives and skipped reasons', async () => {
            uddfImport.reportState.set({
                imported: 1,
                skipped: [{ diveIndex: 2, key: 'uddf.logNotSupported' }],
                warnings: [{ diveIndex: 1, key: 'uddf.tankDropped' }]
            });
            await fixture.whenStable();
            const text = toast()?.textContent ?? '';
            expect(text).toContain('uddf.imported');
            expect(text).toContain('uddf.logNotSupported');
            expect(text).toContain('uddf.tankDropped');
        });

        it('shows error', async () => {
            uddfImport.reportState.set({ imported: 0, skipped: [], warnings: [], error: 'uddf.notUddf' });
            await fixture.whenStable();
            expect(toast()?.textContent).toContain('uddf.notUddf');
        });

        it('is closed by button', async () => {
            uddfImport.reportState.set({ imported: 1, skipped: [], warnings: [] });
            await fixture.whenStable();
            (toast()?.querySelector('.btn-close') as HTMLElement).click();
            await fixture.whenStable();
            expect(toast()).toBeNull();
        });
    });
});

describe('Main menu component OnPush', () => {
    it('renders planner menu after navigation outside the component', async () => {
        TestBed.configureTestingModule({
            imports: [MainMenuComponent],
            providers: [
                provideRouter([]), provideTestTranslate(), provideNoopAnimations(),
                LanguageService, LayoutService, Urls,
                { provide: ManagedDiveSchedules, useValue: createSpyObj<ManagedDiveSchedules>(['cloneSelected']) },
                { provide: ShareDiveService, useValue: createSpyObj<ShareDiveService>(['sharePlan']) },
                { provide: PreferencesStore, useValue: createSpyObj<PreferencesStore>(['save']) },
                { provide: UddfExportService, useValue: new UddfExportStub() },
                { provide: UddfImportService, useValue: new UddfImportStub() }
            ]
        });
        const fixture = await renderOnPush(MainMenuComponent);
        const diveMenu = (): Element | null => (fixture.nativeElement as HTMLElement).querySelector('#dive');
        expect(diveMenu()).toBeNull();

        await TestBed.inject(Router).navigateByUrl('/');
        await fixture.whenStable();

        expect(diveMenu()).not.toBeNull();
    });
});
