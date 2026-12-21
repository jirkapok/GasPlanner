import { TestBed } from '@angular/core/testing';
import { ClipboardService as Clipboard, IClipboardResponse } from 'ngx-clipboard';
import { beforeEach, describe, expect, it } from 'vitest';
import { Subject } from 'rxjs';
import { ClipboardService } from './clipboard.service';
import { ToastService } from './toast.service';

class MockClipboard implements Pick<Clipboard, 'copy' | 'copyResponse$'> {
    private responseSubject = new Subject<IClipboardResponse>();
    public contents = '';
    public copyResponse$ = this.responseSubject.asObservable();

    public copy(text: string): void {
        this.contents = text;
    }

    public emitResponse(isSuccess: boolean): void {
        this.responseSubject.next({ isSuccess });
    }
}

describe('ClipboardService', () => {
    let sut: ClipboardService;
    let mockClipboard: MockClipboard;
    let toast: ToastService;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                ClipboardService,
                ToastService,
                { provide: Clipboard, useClass: MockClipboard }
            ]
        });

        sut = TestBed.inject(ClipboardService);
        mockClipboard = TestBed.inject(Clipboard) as unknown as MockClipboard;
        toast = TestBed.inject(ToastService);
    });

    it('copies specified text to clipboard', () => {
        sut.copy('Lorem ipsum', 'Lorem ipsum copied');

        expect(mockClipboard.contents).toBe('Lorem ipsum');
    });

    it('shows toast on copy success', () => {
        sut.copy('Lorem ipsum', 'Lorem ipsum copied');
        mockClipboard.emitResponse(true);

        expect(toast.isVisible).toBe(true);
    });

    it('shows toast with message on copy success', () => {
        sut.copy('Lorem ipsum', 'Lorem ipsum copied');
        mockClipboard.emitResponse(true);

        expect(toast.textContent).toBe('Lorem ipsum copied');
    });
});
