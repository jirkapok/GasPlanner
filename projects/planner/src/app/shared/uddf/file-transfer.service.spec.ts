import { Mock, MockInstance } from 'vitest';
import { FileTooLargeError, FileTransferService } from './file-transfer.service';

describe('FileTransferService', () => {
    let sut: FileTransferService;
    let clickSpy: MockInstance<(this: HTMLAnchorElement) => void>;
    let shareSpy: Mock<(data?: ShareData) => Promise<void>>;

    const stubStandalone = (standalone: boolean): void => {
        vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: standalone } as MediaQueryList);
    };

    beforeEach(() => {
        sut = new FileTransferService();
        clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
        shareSpy = vi.fn<(data?: ShareData) => Promise<void>>().mockResolvedValue(undefined);
        vi.stubGlobal('navigator', {
            ...navigator,
            share: shareSpy,
            canShare: () => true
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    describe('Download', () => {
        it('uses anchor in browser tab', async () => {
            stubStandalone(false);
            await sut.download('<uddf/>', 'dive.uddf', 'application/xml');
            expect(clickSpy).toHaveBeenCalledTimes(1);
            expect(shareSpy).not.toHaveBeenCalled();
        });

        it('anchor has file name', async () => {
            stubStandalone(false);
            let fileName = '';
            clickSpy.mockImplementation(function(this: HTMLAnchorElement) {
                fileName = this.download;
            });
            await sut.download('<uddf/>', 'dive.uddf', 'application/xml');
            expect(fileName).toBe('dive.uddf');
        });

        it('uses share sheet in installed app', async () => {
            stubStandalone(true);
            await sut.download('<uddf/>', 'dive.uddf', 'application/xml');
            expect(shareSpy).toHaveBeenCalledTimes(1);
            expect(clickSpy).not.toHaveBeenCalled();
        });

        it('falls back to anchor when share fails', async () => {
            stubStandalone(true);
            shareSpy.mockRejectedValue(new DOMException('failed', 'NotAllowedError'));
            await sut.download('<uddf/>', 'dive.uddf', 'application/xml');
            expect(clickSpy).toHaveBeenCalledTimes(1);
        });

        it('does nothing when user cancels share', async () => {
            stubStandalone(true);
            shareSpy.mockRejectedValue(new DOMException('cancelled', 'AbortError'));
            await sut.download('<uddf/>', 'dive.uddf', 'application/xml');
            expect(clickSpy).not.toHaveBeenCalled();
        });
    });

    describe('Read text', () => {
        it('reads file content', async () => {
            const file = new File(['<uddf/>'], 'dive.uddf');
            const content = await sut.readText(file);
            expect(content).toBe('<uddf/>');
        });

        it('rejects file larger than 20 MB', async () => {
            const file = new File(['x'], 'big.uddf');
            Object.defineProperty(file, 'size', { value: FileTransferService.maxFileSize + 1 });
            await expect(sut.readText(file)).rejects.toBeInstanceOf(FileTooLargeError);
        });
    });
});
