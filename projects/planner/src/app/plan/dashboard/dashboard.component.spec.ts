import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Location, NgClass } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { TranslatePipe } from '@ngx-translate/core';
import { NEVER } from 'rxjs';
import { DashboardComponent } from './dashboard.component';
import { DashboardStartUp, InstallPlatform } from '../../shared/startUp';
import { PreferencesStore } from '../../shared/preferencesStore';
import { PlanUrlSerialization } from '../../shared/PlanUrlSerialization';
import { SubViewStorage } from '../../shared/subViewStorage';
import { ViewStates } from '../../shared/viewStates';
import { HelpService } from '../../shared/learn/help.service';
import { ToastService } from '../../shared/toast.service';
import { ViewSwitchService } from '../../shared/viewSwitchService';
import { UnitConversion } from '../../shared/UnitConversion';
import { ReloadDispatcher } from '../../shared/reloadDispatcher';
import { DiveSchedules } from '../../shared/dive.schedules';
import { createSpyObj } from '../../../testing/spy-testing.helpers';
import { renderOnPush } from '../../../testing/onPush.testing';
import { provideTestTranslate } from '../../../testing/translate-testing.helpers';

describe('DashboardComponent install banner', () => {
    const iPhoneAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 ' +
        '(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
    const windowsChromeAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
        '(KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

    let fixture: ComponentFixture<DashboardComponent>;

    const createPlatform = (userAgent: string, maxTouchPoints: number): InstallPlatform & EventTarget =>
        Object.assign(new EventTarget(), {
            navigator: { userAgent, maxTouchPoints, standalone: false },
            matchMedia: () => ({ matches: false })
        });

    const configure = async (platform: InstallPlatform): Promise<void> => {
        const preferences = createSpyObj<PreferencesStore>(
            ['disclaimerEnabled', 'installEnabled', 'disableShowInstall']);
        preferences.disclaimerEnabled.mockReturnValue(false);
        preferences.installEnabled.mockReturnValue(true);

        const startUp = new DashboardStartUp({} as Location, preferences, {} as PlanUrlSerialization,
            {} as SubViewStorage, {} as ViewStates, {} as HelpService, platform);
        vi.spyOn(startUp, 'onDashboard').mockImplementation(() => undefined);
        vi.spyOn(startUp, 'updateQueryParams').mockImplementation(() => undefined);

        await TestBed.configureTestingModule({
            imports: [DashboardComponent],
            providers: [
                provideTestTranslate(),
                { provide: DashboardStartUp, useValue: startUp },
                { provide: ToastService, useValue: { isVisible: false, textContent: '' } },
                { provide: ViewSwitchService, useValue: { isComplex: false } },
                { provide: UnitConversion, useValue: { imperialUnits: false } },
                { provide: ReloadDispatcher, useValue: { infoCalculated$: NEVER, selectedChanged$: NEVER } },
                { provide: DiveSchedules, useValue: {} }
            ]
        })
            // render only the banners, child panels are out of scope here
            .overrideComponent(DashboardComponent, {
                set: { imports: [ReactiveFormsModule, FaIconComponent, NgClass, TranslatePipe], schemas: [CUSTOM_ELEMENTS_SCHEMA] }
            })
            .compileComponents();
    };

    it('shows Apple add to home screen hint on iPhone without install prompt event', async () => {
        await configure(createPlatform(iPhoneAgent, 5));
        fixture = TestBed.createComponent(DashboardComponent);
        fixture.detectChanges();

        const banner = fixture.nativeElement as HTMLElement;
        expect(banner.textContent).toContain('dashboard.installAppleMessage');
        expect(banner.textContent).not.toContain('dashboard.addToHomeScreen');
    });

    it('shows add to home screen button on desktop Chrome after install prompt event', async () => {
        const platform = createPlatform(windowsChromeAgent, 0);
        await configure(platform);
        fixture = await renderOnPush(DashboardComponent);

        platform.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true }));
        await fixture.whenStable();

        const banner = fixture.nativeElement as HTMLElement;
        expect(banner.textContent).toContain('dashboard.addToHomeScreen');
    });
});
