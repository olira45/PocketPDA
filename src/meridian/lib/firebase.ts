export interface OfflineUser {
  uid: string;
  email?: string | null;
  displayName?: string | null;
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: string;
  path: string | null;
}

export const db = null;
export const auth: { currentUser: OfflineUser | null } = { currentUser: null };

export function handleFirestoreError(error: unknown, _operationType?: string, _path?: string | null): void {
  console.warn('[Meridian Offline]', error);
}

export function onAuthStateChanged(
  _auth: unknown,
  callback: (user: OfflineUser | null) => void,
): () => void {
  callback(null);
  return () => {};
}

export async function signInForLiveSync(): Promise<OfflineUser | null> {
  throw new Error('Cloud sync is disabled. PocketPDA operates 100% offline.');
}

export async function signOutLiveSync(): Promise<void> {
  // No-op offline
}
