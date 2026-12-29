import { qrCodePng } from './qrCode';
import { decodeQrPng } from './testing/qr.testing';

describe('QR code', () => {
    const url = 'https://dugong.online/?t=1-15-0-200-0.209-0&de=0-30-102-1,30-30-1098-1&di=20,30&ao=0,0';

    it('encodes the link', () => {
        const png = qrCodePng(url);
        expect(png && decodeQrPng(png)).toBe(url);
    });

    it('has no code for too long text', () => {
        expect(qrCodePng('a'.repeat(3000))).toBeUndefined();
    });
});
