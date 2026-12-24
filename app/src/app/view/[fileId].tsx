import { Stack, useLocalSearchParams } from 'expo-router';
import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, Text, useWindowDimensions } from 'react-native';
import { renderPdf, type Pages } from '../../../modules/pdf-pages';
import { toBase64 } from '../../lib/base64';
import { holdLock } from '../../security/autolock';
import { tempDir, useApp } from '../../ui/AppContext';
import { Button, confirm, errorText, Screen, s, showError } from '../../ui/components';

const MAX_PAGES = 20;

function PdfPage({ data, width, label }: { data: string; width: number; label: string }) {
  const [ratio, setRatio] = useState(1.414);
  return (
    <Image accessibilityLabel={label} source={{ uri: `data:image/jpeg;base64,${data}` }} resizeMode="contain"
      onLoad={({ nativeEvent: { source } }) => setRatio(source.height / source.width)}
      style={{ width, height: width * ratio, backgroundColor: '#fff' }} />
  );
}

export default function ViewFile() {
  const { fileId, itemId } = useLocalSearchParams<{ fileId: string; itemId: string }>();
  const { items, backend } = useApp();
  const file = items.find((i) => i.id === itemId)?.files.find((f) => f.id === fileId);
  const [bytes, setBytes] = useState<Uint8Array>();
  const [uri, setUri] = useState('');
  const [pdf, setPdf] = useState<Pages>();
  const [error, setError] = useState('');
  const { width, height } = useWindowDimensions();
  const isImage = !!file?.mime.startsWith('image/');

  useEffect(() => {
    backend?.readFile(fileId).then(
      (data) => {
        setBytes(data);
        // Images are shown from memory, so no decrypted copy touches the disk.
        if (isImage) setUri(`data:${file!.mime};base64,${toBase64(data)}`);
        if (file?.mime === 'application/pdf') {
          renderPdf(data, MAX_PAGES, 1400).then(setPdf, () =>
            setError('This PDF cannot be shown here. It may be password-protected: use “Open or share”.'));
        }
      },
      (err) => setError(errorText(err)));
  }, [fileId]);

  async function openElsewhere() {
    try {
      tempDir().create({ intermediates: true, idempotent: true });
      const out = new File(tempDir(), file!.name.replace(/[/\\]/g, '_'));
      await out.write(bytes!);
      await holdLock(() => Sharing.shareAsync(out.uri, { mimeType: file!.mime }));
    } catch (err) {
      showError(err);
    }
  }

  const share = () => confirm(
    'Open outside the vault?',
    'The app you choose gets an unprotected copy of this file.',
    'Continue', openElsewhere);

  if (!file) return <Screen><Text style={s.body}>This file is no longer available.</Text></Screen>;
  return (
    <Screen>
      <Stack.Screen options={{ title: file.name }} />
      {!!error && <Text style={s.body}>{error}</Text>}
      {!bytes && !error && <ActivityIndicator />}
      {!!uri && (
        <ScrollView maximumZoomScale={5} minimumZoomScale={1}>
          <Image source={{ uri }} style={{ width: width - 32, height: height * 0.65 }} resizeMode="contain" />
        </ScrollView>
      )}
      {pdf?.pages.map((page, i) => (
        <PdfPage key={i} data={page} width={width - 32} label={`Page ${i + 1} of ${pdf.total}`} />
      ))}
      {!!pdf && pdf.total > pdf.pages.length && (
        <Text style={s.dim}>Showing the first {pdf.pages.length} of {pdf.total} pages.</Text>
      )}
      {!!bytes && <Button kind={isImage || pdf ? 'secondary' : 'primary'} icon="open-in-new" title="Open or share" onPress={share} />}
    </Screen>
  );
}
