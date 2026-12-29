/* eslint-disable no-bitwise -- the PNG format needs bit operations for the checksums and the stored blocks */
import { create, QrMatrix } from 'qrcode/lib/core/qrcode';

// PNG writer without any DOM or Node API, the images are small enough to be stored uncompressed

const moduleSize = 4;
/** white border in modules required around the code */
const border = 4;
/** maximum length of one stored block of the deflate format */
const blockSize = 0xFFFF;
const signature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

const bigEndian = (value: number): number[] => [value >>> 24, (value >>> 16) & 0xFF, (value >>> 8) & 0xFF, value & 0xFF];

const crc32 = (data: number[]): number => {
    let crc = 0xFFFFFFFF;

    for (const byte of data) {
        crc ^= byte;

        for (let bit = 0; bit < 8; bit++) {
            crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0);
        }
    }

    return (crc ^ 0xFFFFFFFF) >>> 0;
};

const adler32 = (data: Uint8Array): number => {
    let a = 1;
    let b = 0;

    for (const byte of data) {
        a = (a + byte) % 65521;
        b = (b + a) % 65521;
    }

    return ((b << 16) | a) >>> 0;
};

const chunk = (type: string, data: number[]): number[] => {
    const content = [...type].map(c => c.charCodeAt(0)).concat(data);
    return bigEndian(data.length).concat(content, bigEndian(crc32(content)));
};

/** zlib stream with stored blocks only */
const zlibStored = (data: Uint8Array): number[] => {
    const result = [0x78, 0x01];

    for (let start = 0; start < data.length; start += blockSize) {
        const block = data.subarray(start, start + blockSize);
        const last = start + blockSize >= data.length ? 1 : 0;
        const length = block.length;
        result.push(last, length & 0xFF, length >>> 8, ~length & 0xFF, (~length >>> 8) & 0xFF);
        block.forEach(byte => result.push(byte));
    }

    return result.concat(bigEndian(adler32(data)));
};

/** 8 bit grayscale scan lines, each starting with filter type none */
const toScanLines = (matrix: QrMatrix, width: number): Uint8Array => {
    const { size } = matrix.modules;
    const lineLength = width + 1;
    const lines = new Uint8Array(lineLength * width);

    for (let y = 0; y < width; y++) {
        const row = Math.floor(y / moduleSize) - border;

        for (let x = 0; x < width; x++) {
            const column = Math.floor(x / moduleSize) - border;
            const dark = row >= 0 && row < size && column >= 0 && column < size && matrix.modules.get(row, column);
            lines[y * lineLength + x + 1] = dark ? 0 : 0xFF;
        }
    }

    return lines;
};

const createMatrix = (text: string): QrMatrix | undefined => {
    try {
        return create(text, { errorCorrectionLevel: 'M' });
    } catch {
        // the text is too long for a QR code
        return undefined;
    }
};

/** PNG image of the QR code, undefined, when the text doesn't fit into a QR code */
export const qrCodePng = (text: string): Uint8Array | undefined => {
    const matrix = createMatrix(text);

    if (!matrix) {
        return undefined;
    }

    const width = (matrix.modules.size + 2 * border) * moduleSize;
    // bit depth 8, grayscale, default compression, filter and no interlace
    const header = bigEndian(width).concat(bigEndian(width), [8, 0, 0, 0, 0]);
    const image = zlibStored(toScanLines(matrix, width));
    return Uint8Array.from(signature.concat(chunk('IHDR', header), chunk('IDAT', image), chunk('IEND', [])));
};
