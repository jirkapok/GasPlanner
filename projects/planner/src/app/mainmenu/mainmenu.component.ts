import { Component, ElementRef, AfterViewInit, ViewChild, signal } from '@angular/core';
import { Urls } from '../shared/navigation.service';
import {
    faBars, faMountainSun, faHouse, faLungs, faTable,
    faWeightHanging, faPercent, faFileLines,
    faFaucet, faShareFromSquare, faTrashCan,
    faClone, faFileExport, faFileImport
} from '@fortawesome/free-solid-svg-icons';
import { ManagedDiveSchedules } from '../shared/managedDiveSchedules';
import { ShareDiveService } from '../shared/ShareDiveService';
import {
    ActivatedRoute,
    NavigationEnd,
    Router, RouterLink,
} from '@angular/router';
import { filter, map, takeUntil } from 'rxjs';
import { Streamed } from '../shared/streamed';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';

import { MdbCollapseModule } from 'mdb-angular-ui-kit/collapse';
import { MdbDropdownModule } from 'mdb-angular-ui-kit/dropdown';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageDropdownComponent } from '../language-dropdown/language-dropdown.component';
import { LayoutService } from '../shared/layout.service';
import { UddfExportService } from '../shared/uddf/uddf-export.service';
import { UddfImportReport, UddfImportService } from '../shared/uddf/uddf-import.service';

@Component({
    selector: 'app-mainmenu',
    templateUrl: './mainmenu.component.html',
    styleUrls: ['./mainmenu.component.scss'],
    imports: [
        RouterLink,
        FaIconComponent,
        MdbCollapseModule,
        MdbDropdownModule,
        TranslatePipe,
        LanguageDropdownComponent
    ]
})
export class MainMenuComponent extends Streamed implements AfterViewInit {
    @ViewChild('mainMenu', { static: true })
    private mainMenuElement!: ElementRef<HTMLElement>;

    public isNavbarCollapsed = true;
    public iconMenu = faBars;
    public iconAltitude = faMountainSun;
    public iconRmv = faLungs;
    public iconPlanner = faHouse;
    public iconNdl = faTable;
    public iconWeight = faWeightHanging;
    public iconGasProperties = faFileLines;
    public iconNitrox = faPercent;
    public iconBlender = faFaucet;
    public iconShare = faShareFromSquare;
    public iconClone = faClone;
    public iconDelete = faTrashCan;
    public iconExport = faFileExport;
    public iconImport = faFileImport;
    // changed by router events outside Angular template events
    private readonly _inPlanner = signal(false);

    constructor(
        private router: Router,
        private route: ActivatedRoute,
        private schedules: ManagedDiveSchedules,
        private share: ShareDiveService,
        private layoutService: LayoutService,
        private uddfExport: UddfExportService,
        private uddfImport: UddfImportService,
        public urls: Urls) {
        super();
        this.router.events.pipe(
            takeUntil(this.unsubscribe$),
            filter((event) => event instanceof NavigationEnd),
            map(() => this.rootRoute(this.route)),
            filter((r: ActivatedRoute) => r.outlet === 'primary'),
        ).subscribe((currentRoute: ActivatedRoute) => {
            this._inPlanner.set(currentRoute.snapshot.url.length === 0);
        });
    }

    public get inPlanner(): boolean {
        return this._inPlanner();
    }

    public get canDeleteDive(): boolean {
        return !this.schedules.empty;
    }

    public get canExportUddf(): boolean {
        return this.uddfExport.canExport;
    }

    public get canExportAllUddf(): boolean {
        return this.uddfExport.canExportAll;
    }

    public get importReport(): UddfImportReport | undefined {
        return this.uddfImport.report;
    }

    // Register component's height with LayoutService
    ngAfterViewInit(): void {
        const element = this.mainMenuElement.nativeElement;

        const resizeObserver = new ResizeObserver(() =>
            this.layoutService.mainMenuHeight = element.getBoundingClientRect().height
        );

        resizeObserver.observe(element);

        this.unsubscribe$.subscribe(() => {
            resizeObserver.disconnect();
            this.layoutService.mainMenuHeight = 0;
        });
    }

    public saveDefaults(): void {
        this.schedules.saveDefaults();
    }

    public loadDefaults(): void {
        this.schedules.loadDefaults();
    }

    public cloneDive(): void {
        this.schedules.cloneSelected();
    }

    public cloneDeeper(): void {
        this.schedules.cloneSelectedDeeper();
    }

    public cloneLonger(): void {
        this.schedules.cloneSelectedLonger();
    }

    public cloneDeeperAndLonger(): void {
        this.schedules.cloneSelectedDeeperAndLonger();
    }

    public shareDive(): void {
        void this.share.sharePlan();
    }

    public exportUddf(): void {
        void this.uddfExport.downloadSelected();
    }

    public exportAllUddf(): void {
        void this.uddfExport.downloadAll();
    }

    public importUddf(input: HTMLInputElement): void {
        const file = input.files?.[0];
        // allows to import the same file again
        input.value = '';

        if (file) {
            void this.uddfImport.importFile(file);
        }
    }

    public hideImportReport(): void {
        this.uddfImport.hideReport();
    }

    public deleteDive(): void {
        const dive = this.schedules.selected;
        this.schedules.remove(dive);
    }

    private rootRoute(route: ActivatedRoute): ActivatedRoute {
        while (route.firstChild) {
            route = route.firstChild;
        }
        return route;
    }
}
