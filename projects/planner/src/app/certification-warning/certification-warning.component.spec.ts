import { TestBed } from '@angular/core/testing';
import { ViolationKind } from 'scuba-physics';
import { CertificationWarningComponent } from './certification-warning.component';
import { DiveSchedules } from '../shared/dive.schedules';
import { planTestProviders } from '../../testing/plan.testing';
import { renderOnPush } from '../../testing/onPush.testing';

describe('CertificationWarningComponent', () => {
    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: planTestProviders,
            imports: [CertificationWarningComponent]
        });
    });

    const render = async (area: 'tanks' | 'depths') => {
        const fixture = await renderOnPush(CertificationWarningComponent, { area });
        const icon = (): HTMLElement | null => (fixture.nativeElement as HTMLElement).querySelector('#certificationWarningIcon');
        return { fixture, icon };
    };

    const violate = (kind: ViolationKind): void => {
        TestBed.inject(DiveSchedules).selected.diveResult.updateCertificationViolations([{ kind }]);
    };

    it('hidden without violations', async () => {
        const { icon } = await render('tanks');
        expect(icon()).toBeNull();
    });

    it('shows yellow icon with tanks tooltip for gas violation', async () => {
        const { fixture, icon } = await render('tanks');
        violate(ViolationKind.gas);
        await fixture.whenStable();

        expect(icon()?.classList).toContain('text-warning');
        expect(icon()?.getAttribute('title')).toBe('certificationWarning.tanks');
    });

    it('shows depths tooltip for depth violation', async () => {
        const { fixture, icon } = await render('depths');
        violate(ViolationKind.maxDepth);
        await fixture.whenStable();

        expect(icon()?.getAttribute('title')).toBe('certificationWarning.depths');
    });

    it('depths icon hidden for gas violation', async () => {
        const { fixture, icon } = await render('depths');
        violate(ViolationKind.gas);
        await fixture.whenStable();

        expect(icon()).toBeNull();
    });
});
