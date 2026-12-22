import { Service, signal } from '@angular/core';

// In milliseconds
const DEFAULT_FADEOUT = 5000;

@Service()
export class ToastService {
    private _isVisible = signal(false);
    private _textContent = signal('');
    private fadeoutTimer: ReturnType<typeof setTimeout> | undefined;

    public get isVisible(): boolean {
        return this._isVisible();
    }

    public get textContent(): string {
        return this._textContent();
    }

    public show(text: string): void {
        clearTimeout(this.fadeoutTimer);

        this._textContent.set(text);
        this._isVisible.set(true);

        this.fadeoutTimer = setTimeout(() => this.hide(), DEFAULT_FADEOUT);
    }

    public hide(): void {
        clearTimeout(this.fadeoutTimer);
        this.fadeoutTimer = undefined;

        this._isVisible.set(false);
    }
}
