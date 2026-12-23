import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import type { ReportDay } from '@/lib/types';

import {
  buildStatementCsv,
  buildStatementHtml,
  type StatementData,
} from './statement';

/**
 * Statement download/share.
 * Device par: expo-print se A4 PDF file banti hai, expo-sharing se
 * share/download sheet khulti hai. CSV expo-file-system se file ban
 * kar share hoti hai.
 * Web par expo-print ka printToFileAsync HTML ko ignore kar ke sirf
 * window.print() chalata hai, is liye web par statement HTML ek nayi
 * print window mein khulta hai — wahan se "Save as PDF" (A4) ho jata
 * hai. CSV web par seedha download hoti hai.
 * Har function toast ke liye paigham wapas karta hai.
 */

/** A4 size points mein (72 PPI) — expo-print ke width/height. */
const A4_WIDTH = 595;
const A4_HEIGHT = 842;

interface WebWindow {
  document: {
    write: (html: string) => void;
    close: () => void;
  };
  focus: () => void;
  print: () => void;
}

interface WebDocument {
  createElement: (tag: string) => {
    href: string;
    download: string;
    click: () => void;
    remove: () => void;
    style: Record<string, string>;
    srcdoc?: string;
    contentWindow?: WebWindow | null;
    onload?: (() => void) | null;
  };
  body: { appendChild: (node: unknown) => void };
}

function webGlobals(): {
  window?: { open: (url: string, target: string) => WebWindow | null };
  document?: WebDocument;
  Blob?: typeof Blob;
  URL?: typeof URL;
  setTimeout: typeof setTimeout;
} {
  return globalThis as never;
}

/** Web: statement HTML print window mein kholo taake PDF save ho sake. */
function printStatementOnWeb(html: string): string {
  const { window: webWindow, document: webDocument, setTimeout: later } =
    webGlobals();
  const popup = webWindow?.open('', '_blank');
  if (popup) {
    popup.document.write(html);
    popup.document.close();
    popup.focus();
    later(() => popup.print(), 400);
    return 'Statement khul gaya — print window mein "Save as PDF" chunein';
  }
  if (webDocument) {
    // Popup band ho to chhupa iframe se print karwao.
    const frame = webDocument.createElement('iframe');
    frame.style.position = 'fixed';
    frame.style.right = '0';
    frame.style.bottom = '0';
    frame.style.width = '0';
    frame.style.height = '0';
    frame.style.border = '0';
    frame.onload = () => {
      later(() => frame.contentWindow?.print(), 250);
      later(() => frame.remove(), 60000);
    };
    frame.srcdoc = html;
    webDocument.body.appendChild(frame);
    return 'Print window khul raha hai — "Save as PDF" chunein';
  }
  throw new Error('Web print available nahi hai');
}

/** Web: text file (CSV) seedha download karo. */
function downloadTextOnWeb(
  filename: string,
  text: string,
  mimeType: string,
): string {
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
  return 'CSV download ho gaya';
}

async function shareFile(
  uri: string,
  mimeType: string,
  dialogTitle: string,
): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  try {
    await Sharing.shareAsync(uri, {
      mimeType,
      dialogTitle,
      UTI: mimeType === 'application/pdf' ? 'com.adobe.pdf' : 'public.text',
    });
  } catch (error) {
    // Share sheet band/cancel karna error nahi — file ban chuki hai.
    // (Device test mein sheet ke saath error toast bhi aa gaya tha.)
    console.log('[statement] share band hua', error);
  }
  return true;
}

/** Statement PDF banao aur share/download karo. */
export async function downloadStatementPdf(
  data: StatementData,
): Promise<string> {
  const html = buildStatementHtml(data);
  if (Platform.OS === 'web') {
    return printStatementOnWeb(html);
  }
  const { uri } = await Print.printToFileAsync({
    html,
    width: A4_WIDTH,
    height: A4_HEIGHT,
  });
  // File ko pehchan wala naam do taake share/save mein saaf dikhe.
  const named = new File(Paths.cache, `${data.fileBase}.pdf`);
  try {
    if (named.exists) named.delete();
  } catch {}
  await new File(uri).copy(named, { overwrite: true });
  const shared = await shareFile(
    named.uri,
    'application/pdf',
    `Digital Munshi Statement — ${data.periodLabel}`,
  );
  return shared
    ? 'Statement PDF tayyar hai'
    : 'Statement PDF ban gaya, lekin share available nahi hai';
}

/** Statement CSV banao aur share/download karo. */
export async function downloadStatementCsv(
  data: StatementData,
  days: ReportDay[],
): Promise<string> {
  const csv = buildStatementCsv(data, days);
  const filename = `${data.fileBase}.csv`;
  if (Platform.OS === 'web') {
    return downloadTextOnWeb(filename, csv, 'text/csv;charset=utf-8');
  }
  const file = new File(Paths.cache, filename);
  await file.write(csv);
  const shared = await shareFile(
    file.uri,
    'text/csv',
    `Digital Munshi Statement CSV — ${data.periodLabel}`,
  );
  return shared
    ? 'Statement CSV tayyar hai'
    : 'Statement CSV ban gaya, lekin share available nahi hai';
}
