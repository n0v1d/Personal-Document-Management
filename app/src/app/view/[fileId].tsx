import { Stack, useLocalSearchParams } from 'expo-router';
import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, Text, useWindowDimensions } from 'react-native';
import { toBase64 } from '../../lib/base64';
import { holdLock } from '../../security/autolock';
import { tempDir, useApp } from '../../ui/AppContext';
import { Button, confirm, errorText, Screen, s, showError } from '../../ui/components';

export default function ViewFile() {
  const { fileId, itemId } = useLocalSearchParams<{ fileId: string; itemId: string }>();
  const { items, backend } = useApp();
  const file = items.find((i) => i.id === itemId)?.files.find((f) => f.id === fileId);
  const [bytes, setBytes] = useState<Uint8Array>();
  const [uri, setUri] = useState('');
  const [error, setError] = useState('');
  const { width, height } = useWindowDimensions();
  const isImage = !!file?.mime.startsWith('image/');

  useEffect(() => {
    backend?.readFile(fileId).then(
      (data) => {
        setBytes(data);
        // Images are shown from memory, so no decrypted copy touches the disk.
        if (isImage) setUri(`data:${file!.mime};base64,${toBase64(data)}`);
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
      {!!bytes && <Button kind={isImage ? 'secondary' : 'primary'} icon="open-in-new" title="Open or share" onPress={share} />}
    </Screen>
  );
}
