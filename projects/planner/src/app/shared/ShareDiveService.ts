import { inject, Service } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { MdbModalService } from 'mdb-angular-ui-kit/modal';
import { QrCodeModalComponent } from '../qr-code-modal/qr-code-modal.component';
import { ClipboardService } from './clipboard.service';

@Service()
export class ShareDiveService {
    private clipboard = inject(ClipboardService);
    private modalService = inject(MdbModalService);
    private translate = inject(TranslateService);

    public async sharePlan(): Promise<void> {
        const copyMessage = this.translate.instant('dashboard.shareUrlCopied');
        const url = window.location.href;
        const shareData: ShareData = { url };

        if (!this.canUseShareApi(shareData)) {
            this.clipboard.copy(url, copyMessage);
            return;
        }

        try {
            await navigator.share(shareData);
        } catch (error) {
            const name = (error as DOMException)?.name;

            // If the user intentionally cancels sharing
            if (name === 'AbortError') {
                return;
            }

            // Some browsers get stuck on navigator.share() and never resolve
            // the Promise, causing an InvalidStateError on the next call
            if (name === 'InvalidStateError') {
                this.clipboard.copy(url, copyMessage);
                return;
            }

            throw error;
        }
    }

    public sharePlanQrCode(): void {
        this.modalService.open(QrCodeModalComponent);
    }

    private canUseShareApi(shareData: ShareData): boolean {
        return typeof navigator.share === 'function' &&
                (typeof navigator.canShare !== 'function' || navigator.canShare(shareData));
    }
}
