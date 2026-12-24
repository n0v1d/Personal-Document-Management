import { requireNativeModule } from 'expo-modules-core';

export interface Pages {
  /** One base64 JPEG per page, up to the limit asked for. */
  pages: string[];
  total: number;
}

const native = requireNativeModule<{ render(bytes: Uint8Array, maxPages: number, width: number): Promise<Pages> }>('PdfPages');

/** Draws the pages of a PDF with the phone's own renderer. Rejects for damaged or password-protected files. */
export const renderPdf = (bytes: Uint8Array, maxPages: number, width: number) => native.render(bytes, maxPages, width);
