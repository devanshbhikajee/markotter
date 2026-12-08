export const INSPECTION_RELOAD_MESSAGE =
  'Markotter was updated. Reload it in chrome://extensions, then reopen it from the toolbar to enable page inspection.';

export function requireInspectionApi(feature: 'scripting' | 'sidePanel') {
  if (!chrome.runtime.getManifest().permissions?.includes(feature) || !chrome[feature])
    throw new Error(INSPECTION_RELOAD_MESSAGE);
}

export async function activeWebTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url || !/^https?:\/\//i.test(tab.url))
    throw new Error(
      'Open Markotter on a regular webpage. Chrome pages, PDFs, and the Web Store may block inspection.',
    );
  return tab as chrome.tabs.Tab & { id: number };
}
export function pageAccessError(error?: unknown) {
  const message = error instanceof Error ? error.message : '';
  if (message === INSPECTION_RELOAD_MESSAGE || message.startsWith('Open Markotter on a regular'))
    return message;
  if (/cannot access|missing host permission|extensions gallery|chrome:\/\//i.test(message))
    return 'Chrome has not granted access to this page. Reopen Markotter from the page’s toolbar icon. Chrome pages and the Web Store cannot be inspected.';
  return 'Page inspection could not start. Refresh the webpage and reopen Markotter from its toolbar icon.';
}
