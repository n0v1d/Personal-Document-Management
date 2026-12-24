import { requireNativeModule } from 'expo-modules-core';

const native = requireNativeModule<{ recognize(uri: string): Promise<string[]> }>('Ocr');

/** Reads the text in an image on the phone: Apple Vision on iOS, Tesseract on Android. */
export const recognizeText = (uri: string) => native.recognize(uri);
