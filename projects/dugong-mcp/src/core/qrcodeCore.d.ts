/** Only the matrix generator, rendering of the library needs canvas or Node APIs */
declare module 'qrcode/lib/core/qrcode' {
    export interface QrMatrix {
        modules: {
            size: number;
            get(row: number, column: number): number;
        };
    }

    export function create(text: string, options: { errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H' }): QrMatrix;
}
