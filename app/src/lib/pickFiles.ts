import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { extractTextFromImage, isSupported } from 'expo-text-extractor';
import { renderPdf } from '../../modules/pdf-pages';
import type { NewFile } from '../data/backend';
import { fromBase64 } from './base64';
import { holdLock } from '../security/autolock';

export type Source = 'camera' | 'photos' | 'files';
type Picked = { uri: string; name: string; mime: string; width?: number };

const MAX_WIDTH = 2200;

async function choose(source: Source): Promise<Picked[]> {
  if (source === 'files') {
    const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], multiple: true });
    return (result.assets ?? []).map((a) => ({ uri: a.uri, name: a.name, mime: a.mimeType ?? 'application/octet-stream' }));
  }
  if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
    throw new Error('Allow camera access in your phone settings to scan documents.');
  }
  const result = source === 'camera'
    ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'] })
    : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true });
  return (result.assets ?? []).map((a, i) => ({
    uri: a.uri, name: a.fileName ?? `Scan ${Date.now()}-${i + 1}.jpg`, mime: 'image/jpeg', width: a.width,
  }));
}

function discard(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // Already gone, or not a file this app owns.
  }
}

/** Pages of a PDF that are searched for text. */
const OCR_PAGES = 3;

async function readPdf(bytes: Uint8Array): Promise<string[]> {
  const found: string[] = [];
  const { pages } = await renderPdf(bytes, OCR_PAGES, 1600);
  for (const [i, page] of pages.entries()) {
    const temp = new File(Paths.cache, `ocr-${Date.now()}-${i}.jpg`);
    try {
      await temp.write(fromBase64(page));
      found.push(...(await extractTextFromImage(temp.uri)));
    } finally {
      discard(temp.uri);
    }
  }
  return found;
}

/** Reads picked files into memory, runs on-device OCR on images and PDFs, and removes the plaintext temp copies. */
export async function pickFiles(source: Source): Promise<{ files: NewFile[]; text: string }> {
  const picked = await holdLock(() => choose(source));
  const files: NewFile[] = [];
  const texts: string[] = [];
  const temps = picked.map((p) => p.uri);

  try {
    for (const p of picked) {
      let { uri, name, mime } = p;
      if (mime.startsWith('image/')) {
        const context = ImageManipulator.manipulate(uri);
        if ((p.width ?? 0) > MAX_WIDTH) context.resize({ width: MAX_WIDTH });
        const saved = await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
        uri = saved.uri;
        temps.push(uri);
        name = `${name.replace(/\.\w+$/, '')}.jpg`;
        mime = 'image/jpeg';
        // OCR is a convenience; a failure must not block saving the document.
        if (isSupported) texts.push(...(await extractTextFromImage(uri).catch(() => [])));
      }
      const bytes = await new File(uri).bytes();
      if (mime === 'application/pdf' && isSupported) texts.push(...(await readPdf(bytes).catch(() => [])));
      files.push({ name, mime, bytes });
    }
  } finally {
    // Also on failure, so no plaintext copy of a document is left in the cache.
    temps.forEach(discard);
  }
  return { files, text: texts.join('\n') };
}
