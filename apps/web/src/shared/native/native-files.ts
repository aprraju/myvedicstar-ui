import { FileViewer } from '@capacitor/file-viewer';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

import type { DeviceFiles } from '../services/services';

const FOLDER = 'reports';

/** Writes the file to the app's private cache, replacing the previous one: reports hold birth details. */
async function save(blob: Blob, name: string): Promise<string> {
  await Filesystem.rmdir({ path: FOLDER, directory: Directory.Cache, recursive: true }).catch(
    () => undefined,
  );
  const { uri } = await Filesystem.writeFile({
    path: `${FOLDER}/${name}`,
    directory: Directory.Cache,
    data: await toBase64(blob),
    recursive: true,
  });
  return uri;
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error as Error);
    reader.readAsDataURL(blob);
  });
}

export const nativeFiles: DeviceFiles = {
  async open(blob, name) {
    await FileViewer.openDocumentFromLocalPath({ path: await save(blob, name) });
  },
  async share(blob, name) {
    const uri = await save(blob, name);
    // Rejects when the person closes the share sheet, which is not a failure.
    await Share.share({ files: [uri] }).catch((error: unknown) => {
      if (!/cancel/i.test(String(error))) throw error;
    });
  },
};
