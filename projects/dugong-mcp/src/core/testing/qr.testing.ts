import jsQR from 'jsqr';
import { PNG } from 'pngjs';

/** Reads the text of a QR code PNG image */
export const decodeQrPng = (png: Uint8Array): string | undefined => {
    const image = PNG.sync.read(Buffer.from(png));
    return jsQR(new Uint8ClampedArray(image.data), image.width, image.height)?.data;
};
