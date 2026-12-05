import { Injectable } from '@angular/core';
import { Location } from '@angular/common';
import { PreferencesStore } from './preferencesStore';
import { PlanUrlSerialization } from './PlanUrlSerialization';
import { SubViewStorage } from './subViewStorage';
import { ViewStates } from './viewStates';
import { HelpService } from './learn/help.service';

/** Chromium only, not yet part of the standard DOM typings */
interface BeforeInstallPromptEvent extends Event {
    readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
    prompt(): Promise<void>;
}

@Injectable()
export class DashboardStartUp {
    private _showDisclaimer = true;
    private _showInstallButton = false;
    private allowInstall = false;
    private deferredPrompt: BeforeInstallPromptEvent | null = null;

    constructor(
        private location: Location,
        private preferences: PreferencesStore,
        private urlSerialization: PlanUrlSerialization,
        private viewStore: SubViewStorage,
        private views: ViewStates,
        private help: HelpService
    ) {
        this._showDisclaimer = this.preferences.disclaimerEnabled();
        this._showInstallButton = this.preferences.installEnabled();
    }

    public get showDisclaimer(): boolean {
        return this._showDisclaimer;
    }

    public get showInstallButton(): boolean {
        return this.allowInstall && this._showInstallButton;
    }

    public get showAppleInstall(): boolean {
        const userAgent = window.navigator.userAgent.toLowerCase();
        const isIOs = /iphone|ipad|ipod/.test(userAgent);
        const isInStandaloneMode = ('standalone' in window.navigator) && (window.navigator.standalone);
        return isIOs && !isInStandaloneMode;
    }

    public onDashboard(): void {
        const query = window.location.search;

        if (query === '' || this.views.started) {
            // no need to restore the state, since dives are kept in service states
            // no calculation needed because it was already done in reload
        } else {
            // the only view which loads from parameters instead of view state
            this.urlSerialization.fromUrl(query);
        }

        // cant do in constructor, since the state may be changed
        this.viewStore.saveMainView();
        this.showLearnWelcome();

        // in case it fails we need to reset the parameters
        // or in case of navigation to dashboard with only one dive
        this.updateQueryParams();
    }

    public stopDisclaimer(): void {
        this._showDisclaimer = false;
        this.preferences.disableDisclaimer();
    }

    public stopShowInstallButton(): void {
        this._showInstallButton = false;
        this.preferences.disableShowInstall();
    }

    public updateQueryParams(): void {
        let urlParams = this.urlSerialization.toUrl();
        const maxUrlRecommendedLength = 2048;

        if (urlParams.length > maxUrlRecommendedLength) {
            console.warn('Created url parameters with length longer than acceptable in some browsers');
        }

        if(urlParams.length > 0) {
            urlParams = '?' + urlParams;
        }

        this.location.go(urlParams);
    }

    public onbeforeinstallprompt(e: Event): void {
        e.preventDefault();
        this.deferredPrompt = e as BeforeInstallPromptEvent;
        this.allowInstall = true;
    }

    public addToHomeScreen(): void {
        this.allowInstall = false;
        this.stopShowInstallButton();

        if (this.deferredPrompt) {
            void this.deferredPrompt.prompt();
            void this.deferredPrompt.userChoice
                .then(() => {
                    this.deferredPrompt = null;
                });
        }
    }

    private showLearnWelcome(): void {
        const threeMinutes = 3 * 60 * 1000;

        setTimeout(() => {
            if (this.preferences.quizWelcomeEnabled()) {
                this.preferences.disableQuizWelcome();
                // attaching the overlay view notifies Angular, even when opened by timer
                this.help.openLearnWelcome();
            }
        }, threeMinutes);
    }
}
