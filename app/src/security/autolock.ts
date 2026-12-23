let held = 0;

/** Keeps the vault unlocked while a system screen (camera, file picker, share sheet) covers the app. */
export async function holdLock<T>(task: () => Promise<T>): Promise<T> {
  held++;
  try {
    return await task();
  } finally {
    // The app regains focus slightly after the picker resolves.
    setTimeout(() => held--, 1000);
  }
}

export const lockHeld = () => held > 0;
