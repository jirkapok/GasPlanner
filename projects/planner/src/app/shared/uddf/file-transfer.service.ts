import { Injectable } from '@angular/core';

export class FileTooLargeError extends Error {
    public readonly key = 'uddf.fileTooLarge';

    constructor() {
        super('uddf.fileTooLarge');
    }
}

/** Downloads (or shares in installed PWA) and reads text files, all client side (spec §8). */
@Injectable()
export class FileTransferService {
    /** 20 MB */
    public static readonly maxFileSize = 20 * 1024 * 1024;

    public async download(content: string, fileName: string, mime: string): Promise<void> {
        const blob = new Blob([content], { type: mime });
        const file = new File([blob], fileName, { type: mime });

        if (this.canShareFile(file)) {
            try {
                await navigator.share({ files: [file] });
                return;
            } catch (error) {
                // user cancelled the share sheet, nothing to do
                if ((error as DOMException)?.name === 'AbortError') {
                    return;
                }
            }
        }

        this.downloadByAnchor(blob, fileName);
    }

    public async readText(file: File): Promise<string> {
        if (file.size > FileTransferService.maxFileSize) {
            throw new FileTooLargeError();
        }

        return await file.text();
    }

    /** iOS standalone PWA ignores download attribute on blob links, share sheet allows "Save to Files" */
    private canShareFile(file: File): boolean {
        const standalone = typeof window.matchMedia === 'function' &&
            window.matchMedia('(display-mode: standalone)').matches;
        return standalone && typeof navigator.share === 'function' &&
            typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
    }

    private downloadByAnchor(blob: Blob, fileName: string): void {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = fileName;
        anchor.style.display = 'none';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
    }
}
