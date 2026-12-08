export const SESSION_TTL = 8 * 60 * 60 * 1000;
type Validator<T> = (value: unknown) => value is T;

export function unwrapSession<T>(
  raw: unknown,
  validate: Validator<T>,
  now = Date.now(),
): T | undefined {
  if (typeof raw !== 'object' || raw === null) return;
  const entry = raw as Record<string, unknown>;
  if (
    entry.version !== 1 ||
    typeof entry.expiresAt !== 'number' ||
    !Number.isFinite(entry.expiresAt) ||
    entry.expiresAt <= now ||
    entry.expiresAt > now + SESSION_TTL ||
    !validate(entry.value)
  )
    return;
  return entry.value;
}

export async function readSession<T>(key: string, validate: Validator<T>): Promise<T | undefined> {
  const entry = (await chrome.storage.session.get(key))[key] as unknown;
  const value = unwrapSession(entry, validate);
  if (entry !== undefined && value === undefined) await chrome.storage.session.remove(key);
  return value;
}

const pendingWrites = new Set<Promise<void>>();
export function writeSession<T>(key: string, value: T): Promise<void> {
  // Dispatch immediately. A popup-owned debounce or promise queue can be destroyed on closure.
  const write = chrome.storage.session.set({
    [key]: { version: 1, expiresAt: Date.now() + SESSION_TTL, value },
  });
  pendingWrites.add(write);
  void write.then(
    () => pendingWrites.delete(write),
    () => pendingWrites.delete(write),
  );
  return write;
}

export async function readLocal<T>(key: string, validate: Validator<T>, fallback: T): Promise<T> {
  const value = (await chrome.storage.local.get(key))[key] as unknown;
  return validate(value) ? value : fallback;
}

export async function clearSavedData(): Promise<void> {
  await Promise.allSettled(pendingWrites);
  await chrome.storage.session.clear();
  await chrome.storage.local.clear();
}

export async function currentPageUrl(): Promise<string | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || !/^https?:\/\//i.test(tab.url)) return;
  try {
    const url = new URL(tab.url);
    return url.username || url.password ? undefined : url.href;
  } catch {
    return;
  }
}

export function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}
