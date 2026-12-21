import { vi } from 'vitest';

/**
 * An in-memory localStorage for component tests. jsdom provides one, but newer
 * Node versions define their own global `localStorage` that shadows it and has
 * no working methods without a flag, so tests install this instead.
 */
export function installMemoryStorage(): Storage {
  const items = new Map<string, string>();
  const storage = {
    getItem: (key: string) => (items.has(key) ? items.get(key)! : null),
    setItem: (key: string, value: string) => void items.set(key, String(value)),
    removeItem: (key: string) => void items.delete(key),
    clear: () => items.clear(),
    key: (index: number) => [...items.keys()][index] ?? null,
    get length() {
      return items.size;
    },
  } as Storage;

  vi.stubGlobal('localStorage', storage);
  Object.defineProperty(window, 'localStorage', { value: storage, configurable: true });
  return storage;
}
