import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MdbModalService } from 'mdb-angular-ui-kit/modal';
import { ShareDiveService } from './ShareDiveService';
import { ClipboardService } from './clipboard.service';
import { QrCodeModalComponent } from '../qr-code-modal/qr-code-modal.component';
import { provideTestTranslate } from '../../testing/translate-testing.helpers';

describe('ShareDiveService', () => {
    let sut: ShareDiveService;
    let copy: ReturnType<typeof vi.fn>;
    let open: ReturnType<typeof vi.fn>;

    const copyMessage = 'dashboard.shareUrlCopied';

    beforeEach(() => {
        copy = vi.fn();
        open = vi.fn();

        TestBed.configureTestingModule({
            providers: [
                ShareDiveService,
                { provide: MdbModalService, useValue: { open } },
                { provide: ClipboardService, useValue: { copy } },
                provideTestTranslate()
            ],
        });

        sut = TestBed.inject(ShareDiveService);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('copies the URL when the Web Share API is unavailable', async () => {
        vi.stubGlobal('navigator', {});

        await sut.sharePlan();

        expect(copy).toHaveBeenCalledWith(window.location.href, copyMessage);
    });

    it('copies the URL when canShare rejects the share data', async () => {
        const share = vi.fn();
        const canShare = vi.fn().mockReturnValue(false);
        vi.stubGlobal('navigator', { share, canShare });

        await sut.sharePlan();

        expect(copy).toHaveBeenCalledWith(window.location.href, copyMessage);
    });

    it('uses the Web Share API when sharing succeeds', async () => {
        const share = vi.fn().mockResolvedValue(undefined);
        vi.stubGlobal('navigator', { share });

        await sut.sharePlan();

        expect(share).toHaveBeenCalledWith({ url: window.location.href });
    });

    it('does not copy when the user cancels sharing', async () => {
        const share = vi.fn().mockRejectedValue(
            new DOMException('Share cancelled', 'AbortError')
        );
        vi.stubGlobal('navigator', { share });

        await sut.sharePlan();

        expect(copy).not.toHaveBeenCalled();
    });

    it('copies the URL on InvalidStateError', async () => {
        const error = new DOMException('Share is already active', 'InvalidStateError');
        const share = vi.fn().mockRejectedValue(error);
        vi.stubGlobal('navigator', { share });

        await sut.sharePlan();

        expect(copy).toHaveBeenCalledWith(window.location.href, copyMessage);
    });

    it('rethrows other share errors', async () => {
        const error = new Error('Sharing failed');
        const share = vi.fn().mockRejectedValue(error);
        vi.stubGlobal('navigator', { share });

        await expect(sut.sharePlan()).rejects.toBe(error);
    });

    it('opens the QR code modal', () => {
        sut.sharePlanQrCode();

        expect(open).toHaveBeenCalledWith(QrCodeModalComponent);
    });
});
