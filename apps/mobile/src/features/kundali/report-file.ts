import { File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

const PDF = 'application/pdf';
const GRANT_READ_URI_PERMISSION = 1;

/** Saves a downloaded report in the app's cache, where the system may clear it, and returns its file URI. */
export async function saveReport(pdf: Blob, name: string): Promise<string> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(await toBase64(pdf), { encoding: 'base64' });
  return file.uri;
}

/** Opens the PDF in the phone's viewer; when there is none (or on iOS) the share sheet offers what can read it. */
export async function openReport(uri: string): Promise<void> {
  if (Platform.OS === 'android') {
    try {
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        data: new File(uri).contentUri,
        type: PDF,
        flags: GRANT_READ_URI_PERMISSION,
      });
      return;
    } catch {
      // No app on the phone opens PDFs.
    }
  }
  await shareReport(uri);
}

export async function shareReport(uri: string): Promise<void> {
  await Sharing.shareAsync(uri, { mimeType: PDF, UTI: 'com.adobe.pdf' });
}

/** React Native's Blob has no arrayBuffer(); FileReader is its supported way to the bytes. */
function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('The report could not be read.'));
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.readAsDataURL(blob);
  });
}
