import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import type { PersistedState } from '@/lib/db';

import {
  backupFileName,
  buildBackup,
  buildEntriesCsv,
  entriesCsvFileName,
} from './backup';

/**
 * Backup file bahar bhejna aur restore ke liye file chunna.
 * Device par: expo-file-system se file banti hai, expo-sharing se
 * share sheet khulti hai (WhatsApp / Drive / Files mein mehfooz
 * karein). Restore par expo-document-picker se file chuni jati hai.
 * Web par: download seedha hota hai, restore par browser ka file
 * chooser khulta hai.
 * Har function toast ke liye Roman Urdu paigham wapas karta hai;
 * picker cancel ho to null (koi toast nahi, data waisa hi).
 */

interface WebFileInput {
  type: string;
  accept: string;
  style: Record<string, string>;
  files: { 0?: { text: () => Promise<string> }; length: number } | null;
  onchange: (() => void) | null;
  click: () => void;
  remove: () => void;
}

interface WebDocument {
  createElement: (tag: string) => {
    href: string;
    download: string;
    click: () => void;
    remove: () => void;
  } & WebFileInput;
  body: { appendChild: (node: unknown) => void };
}

function webGlobals(): {
  document?: WebDocument;
  Blob?: typeof Blob;
  URL?: typeof URL;
} {
  return globalThis as never;
}

/** Web: text file seedha download karo. */
function downloadTextOnWeb(
  filename: string,
  text: string,
  mimeType: string,
): void {
  const { document: webDocument, Blob: WebBlob, URL: WebURL } = webGlobals();
  if (!webDocument || !WebBlob || !WebURL) {
    throw new Error('Web download available nahi hai');
  }
  const blob = new WebBlob([text], { type: mimeType });
  const url = WebURL.createObjectURL(blob);
  const link = webDocument.createElement('a');
  link.href = url;
  link.download = filename;
  webDocument.body.appendChild(link);
  link.click();
  link.remove();
  WebURL.revokeObjectURL(url);
}

/** Device: file cache mein likho aur share sheet kholo. */
async function shareTextFile(
  filename: string,
  text: string,
  mimeType: string,
  dialogTitle: string,
): Promise<boolean> {
  const file = new File(Paths.cache, filename);
  await file.write(text);
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(file.uri, {
    mimeType,
    dialogTitle,
    UTI: mimeType === 'application/json' ? 'public.json' : 'public.text',
  });
  return true;
}

/** Poora backup JSON export karo — share sheet (device) / download (web). */
export async function exportBackupJson(
  state: PersistedState,
): Promise<string> {
  const backup = buildBackup(state);
  const filename = backupFileName();
  const json = JSON.stringify(backup, null, 2);
  if (Platform.OS === 'web') {
    downloadTextOnWeb(filename, json, 'application/json;charset=utf-8');
    return 'Backup file download ho gayi — mehfooz jagah rakh lein';
  }
  const shared = await shareTextFile(
    filename,
    json,
    'application/json',
    'Digital Munshi Backup',
  );
  return shared
    ? 'Backup file tayyar hai — WhatsApp ya Drive mein mehfooz kar lein'
    : 'Backup file ban gayi, lekin share available nahi hai';
}

/** Saari entries ki CSV export karo. */
export async function exportEntriesCsv(
  state: PersistedState,
): Promise<string> {
  const csv = buildEntriesCsv(state);
  const filename = entriesCsvFileName();
  if (Platform.OS === 'web') {
    downloadTextOnWeb(filename, csv, 'text/csv;charset=utf-8');
    return 'Entries ki CSV download ho gayi';
  }
  const shared = await shareTextFile(
    filename,
    csv,
    'text/csv',
    'Digital Munshi Entries CSV',
  );
  return shared
    ? 'Entries ki CSV tayyar hai'
    : 'CSV ban gayi, lekin share available nahi hai';
}

/** Web: chhupa file input kholo, chuni file ka text parho. */
function pickBackupTextOnWeb(): Promise<string | null> {
  const { document: webDocument } = webGlobals();
  if (!webDocument) return Promise.reject(new Error('Web file picker nahi hai'));
  return new Promise((resolve, reject) => {
    const input = webDocument.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';
    let settled = false;
    const settle = (value: string | null) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(value);
    };
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        settle(null);
        return;
      }
      file
        .text()
        .then((text) => settle(text))
        .catch((error: unknown) => {
          if (!settled) {
            settled = true;
            input.remove();
            reject(
              error instanceof Error ? error : new Error('File parhi nahi gayi'),
            );
          }
        });
    };
    webDocument.body.appendChild(input);
    input.click();
    // Chooser band kar dein (cancel) to onchange nahi aata — window par
    // focus wapas aane ke baad bhi file na ho to cancel samjho.
    const globals = globalThis as {
      addEventListener?: (type: string, fn: () => void, opts?: object) => void;
    };
    globals.addEventListener?.(
      'focus',
      () => {
        setTimeout(() => {
          if (!input.files || input.files.length === 0) settle(null);
        }, 600);
      },
      { once: true },
    );
  });
}

/**
 * Restore ke liye backup file chuno aur us ka text wapas karo.
 * Cancel par null — caller kuch nahi karta, data waisa hi rehta hai.
 */
export async function pickBackupText(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return pickBackupTextOnWeb();
  }
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || result.assets.length === 0) return null;
  const asset = result.assets[0];
  return new File(asset.uri).text();
}
