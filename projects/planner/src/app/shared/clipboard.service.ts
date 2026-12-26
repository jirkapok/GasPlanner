import { inject, Service } from '@angular/core';
import { ClipboardService as Clipboard, IClipboardResponse } from 'ngx-clipboard';
import { takeUntil } from 'rxjs';
import { Streamed } from './streamed';
import { ToastService } from './toast.service';

@Service()
export class ClipboardService extends Streamed {
    private clipboard = inject(Clipboard);
    private toast = inject(ToastService);

    private pendingMessage = '';

    constructor() {
        super();

        this.clipboard.copyResponse$.pipe(takeUntil(this.unsubscribe$))
            .subscribe(res =>
                this.handleClipboardResponse(res)
            );
    }

    /** Copies text to the clipboard and shows successMessage in a toast if the copy succeeds. */
    public copy(text: string, successMessage: string): void {
        this.pendingMessage = successMessage;
        this.clipboard.copy(text);
    }

    private handleClipboardResponse(res: IClipboardResponse): void {
        // We do not handle a copy failure, as this is an exceptional circumstance
        if (res.isSuccess) {
            this.toast.show(this.pendingMessage);
        }

        this.pendingMessage = '';
    }
}
