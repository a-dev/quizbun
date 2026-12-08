function getStorageManager(): StorageManager | undefined {
  try {
    return typeof navigator === "undefined" ? undefined : navigator.storage;
  } catch {
    return undefined;
  }
}

export function isStorageApiAvailable(): boolean {
  try {
    const storage = getStorageManager();

    return typeof storage?.persisted === "function" && typeof storage?.persist === "function";
  } catch {
    return false;
  }
}

export async function isStoragePersisted(): Promise<boolean> {
  try {
    const storage = getStorageManager();

    return typeof storage?.persisted === "function" ? await storage.persisted() : false;
  } catch {
    return false;
  }
}

export async function requestStoragePersistence(): Promise<boolean> {
  try {
    const storage = getStorageManager();

    return typeof storage?.persist === "function" ? await storage.persist() : false;
  } catch {
    return false;
  }
}
