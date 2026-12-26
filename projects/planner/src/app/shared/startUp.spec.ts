import { Mocked } from 'vitest';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideLocationMocks } from '@angular/common/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideDocsMarkdown } from './markdownDocs';
import { Location } from '@angular/common';
import { DashboardStartUp, InstallPlatform } from './startUp';
import { PreferencesStore } from './preferencesStore';
import { PlanUrlSerialization } from './PlanUrlSerialization';
import { SubViewStorage } from './subViewStorage';
import { ViewStates } from './viewStates';
import { HelpService } from './learn/help.service';
import { createSpyObj } from '../../testing/spy-testing.helpers';
import { provideTestTranslate } from '../../testing/translate-testing.helpers';

describe('DashboardStartUp', () => {
    let sut: DashboardStartUp;

    beforeEach(() => {
        // only the welcome timer, Angular scheduler still uses real animation frames
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const preferences = createSpyObj<PreferencesStore>(
            ['disclaimerEnabled', 'installEnabled', 'quizWelcomeEnabled', 'disableQuizWelcome']);
        preferences.quizWelcomeEnabled.mockReturnValue(true);
        const urlSerialization = createSpyObj<PlanUrlSerialization>(['fromUrl', 'toUrl']);
        urlSerialization.toUrl.mockReturnValue('');

        TestBed.configureTestingModule({
            providers: [
                DashboardStartUp,
                // the overlay subscribes to location to close on navigation
                provideLocationMocks(),
                { provide: PreferencesStore, useValue: preferences },
                { provide: PlanUrlSerialization, useValue: urlSerialization },
                { provide: SubViewStorage, useValue: createSpyObj<SubViewStorage>(['saveMainView']) },
                { provide: ViewStates, useValue: { started: true } },
                provideHttpClient(),
                provideHttpClientTesting(),
                provideDocsMarkdown(),
                provideTestTranslate()
            ]
        });

        sut = TestBed.inject(DashboardStartUp);
    });

    afterEach(() => {
        TestBed.inject(HelpService).closeHelp();
        vi.useRealTimers();
    });

    it('opens learn welcome sidebar after three minutes', async () => {
        sut.onDashboard();
        vi.advanceTimersByTime(3 * 60 * 1000);
        await TestBed.inject(ApplicationRef).whenStable();

        expect(document.querySelector('app-help-sidebar aside')).not.toBeNull();
    });
});


const iPhoneAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 ' +
    '(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const macAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 ' +
    '(KHTML, like Gecko) Version/17.0 Safari/605.1.15';
const androidAgent = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 ' +
    '(KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

const createPlatform = (
    userAgent: string, maxTouchPoints = 0, standalone = false, displayStandalone = false
): InstallPlatform & EventTarget =>
    Object.assign(new EventTarget(), {
        navigator: { userAgent, maxTouchPoints, standalone },
        matchMedia: (query: string) => ({ matches: displayStandalone && query === '(display-mode: standalone)' })
    });

describe('DashboardStartUp install', () => {
    let installEnabled: boolean;
    let preferences: Mocked<PreferencesStore>;

    const createSut = (platform: InstallPlatform): DashboardStartUp => new DashboardStartUp(
        {} as Location,
        preferences,
        {} as PlanUrlSerialization,
        {} as SubViewStorage,
        {} as ViewStates,
        {} as HelpService,
        platform
    );

    const createPromptEvent = (): Event => new Event('beforeinstallprompt', { cancelable: true });

    beforeEach(() => {
        installEnabled = true;
        preferences = createSpyObj<PreferencesStore>(
            ['disclaimerEnabled', 'installEnabled', 'disableShowInstall', 'disableDisclaimer']);
        preferences.disclaimerEnabled.mockReturnValue(true);
        preferences.installEnabled.mockImplementation(() => installEnabled);
    });

    describe('Apple', () => {
        it('iPhone shows install hint without install prompt event', () => {
            const sut = createSut(createPlatform(iPhoneAgent, 5));
            expect(sut.showAppleInstall).toBe(true);
            expect(sut.showInstallButton).toBe(true);
        });

        it('iPhone in standalone mode hides install hint', () => {
            const sut = createSut(createPlatform(iPhoneAgent, 5, true));
            expect(sut.showAppleInstall).toBe(false);
            expect(sut.showInstallButton).toBe(false);
        });

        it('iPhone in display-mode standalone hides install hint', () => {
            const sut = createSut(createPlatform(iPhoneAgent, 5, false, true));
            expect(sut.showInstallButton).toBe(false);
        });

        it('iPad reporting as Mac with touch shows install hint', () => {
            const sut = createSut(createPlatform(macAgent, 5));
            expect(sut.showAppleInstall).toBe(true);
            expect(sut.showInstallButton).toBe(true);
        });

        it('desktop Mac without touch is not Apple install', () => {
            const sut = createSut(createPlatform(macAgent, 0));
            expect(sut.showAppleInstall).toBe(false);
            expect(sut.showInstallButton).toBe(false);
        });

        it('dismissed hint stays hidden', () => {
            installEnabled = false;
            const sut = createSut(createPlatform(iPhoneAgent, 5));
            expect(sut.showInstallButton).toBe(false);
        });

        it('closing hint hides it', () => {
            const sut = createSut(createPlatform(iPhoneAgent, 5));
            sut.stopShowInstallButton();
            expect(sut.showInstallButton).toBe(false);
        });
    });

    describe('Android', () => {
        it('hides install button without install prompt event', () => {
            const sut = createSut(createPlatform(androidAgent, 5));
            expect(sut.showAppleInstall).toBe(false);
            expect(sut.showInstallButton).toBe(false);
        });

        it('shows install button after install prompt event', () => {
            const sut = createSut(createPlatform(androidAgent, 5));
            sut.onbeforeinstallprompt(createPromptEvent());
            expect(sut.showInstallButton).toBe(true);
        });

        it('shows install button after install prompt event fired outside of dashboard', () => {
            const platform = createPlatform(androidAgent, 5);
            const sut = createSut(platform);
            platform.dispatchEvent(createPromptEvent());
            expect(sut.showInstallButton).toBe(true);
        });
    });
});
