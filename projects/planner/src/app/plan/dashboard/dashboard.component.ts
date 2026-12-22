import { Component, HostListener, OnInit } from '@angular/core';
import { FormGroup, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { faExclamationTriangle, faShareFromSquare } from '@fortawesome/free-solid-svg-icons';
import { takeUntil } from 'rxjs';
import { Streamed } from '../../shared/streamed';
import { ViewSwitchService } from '../../shared/viewSwitchService';
import { UnitConversion } from '../../shared/UnitConversion';
import { DashboardStartUp } from '../../shared/startUp';
import { ReloadDispatcher } from '../../shared/reloadDispatcher';
import { DiveSchedules } from '../../shared/dive.schedules';
import { NgClass } from '@angular/common';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { PlanTabsComponent } from '../plan.tabs/plan.tabs.component';
import { TanksSimpleComponent } from '../tanks-simple/tanks-simple.component';
import { TanksComplexComponent } from '../tanks-complex/tanks-complex.component';
import { DepthsSimpleComponent } from '../depths-simple/depths-simple.component';
import { DepthsComplexComponent } from '../depths-complex/depths-complex.component';
import { DiveOptionsComponent } from '../diveoptions/diveoptions.component';
import { ProfileChartComponent } from '../profilechart/profilechart.component';
import { WayPointsComponent } from '../waypoints/waypoints.component';
import { DiveInfoComponent } from '../diveinfo/diveinfo.component';
import { TranslatePipe } from '@ngx-translate/core';
import { ToastService } from '../../shared/toast.service';

@Component({
    selector: 'app-dashboard',
    templateUrl: './dashboard.component.html',
    styleUrls: ['./dashboard.component.scss'],
    imports: [ReactiveFormsModule, FaIconComponent, PlanTabsComponent, NgClass, TanksSimpleComponent, TanksComplexComponent,
        DepthsSimpleComponent, DepthsComplexComponent, DiveOptionsComponent, ProfileChartComponent, WayPointsComponent,
        DiveInfoComponent, TranslatePipe]
})
export class DashboardComponent extends Streamed implements OnInit {
    public exclamation = faExclamationTriangle;
    public iconShare = faShareFromSquare;
    public rootForm!: FormGroup;

    constructor(
        private toast: ToastService,
        private viewSwitch: ViewSwitchService,
        private units: UnitConversion,
        private dispatcher: ReloadDispatcher,
        public startup: DashboardStartUp,
        private schedules: DiveSchedules,
        private fb: NonNullableFormBuilder) {
        super();
        this.rootForm = this.fb.group({});
    }

    public get isComplex(): boolean {
        return this.viewSwitch.isComplex;
    }

    public get imperialUnits(): boolean {
        return this.units.imperialUnits;
    }

    public ngOnInit(): void {
        this.startup.onDashboard();

        // because the calculation runs in background first it subscribes,
        // than it starts to receive the event.
        this.dispatcher.infoCalculated$.pipe(takeUntil(this.unsubscribe$))
            .subscribe((diveId?: number) => {
                if (this.schedules.selected.id === diveId) {
                    this.startup.updateQueryParams();
                }
            });

        this.dispatcher.selectedChanged$.pipe(takeUntil(this.unsubscribe$))
            .subscribe(() => {
                this.startup.updateQueryParams();
            });
    }

    public get toastVisible(): boolean {
        return this.toast.isVisible;
    }

    public get toastMessage(): string {
        return this.toast.textContent;
    }

    public hideToast(): void {
        this.toast.hide();
    }

    @HostListener('window:beforeinstallprompt', ['$event'])
    public onbeforeinstallprompt(e: Event): void {
        this.startup.onbeforeinstallprompt(e);
    }
}
