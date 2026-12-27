import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastService } from './toast.service';

describe('ToastService', () => {
    let sut: ToastService;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [ToastService]
        });

        sut = TestBed.inject(ToastService);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('shows toast', () => {
        sut.show('Lorem ipsum');

        expect(sut.isVisible).toBe(true);
    });

    it('shows specified toast contents', () => {
        sut.show('Lorem ipsum');

        expect(sut.textContent).toBe('Lorem ipsum');
    });

    it('hides toast', () => {
        sut.hide();

        expect(sut.isVisible).toBe(false);
    });

    it('hides toast after 5 seconds', () => {
        vi.useFakeTimers();

        sut.show('Lorem ipsum');
        vi.advanceTimersByTime(5000);

        expect(sut.isVisible).toBe(false);
    });
});
