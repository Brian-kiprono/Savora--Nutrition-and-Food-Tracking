import { AuthUser, SyncStatus } from '../../types/nutrition';
import { localRepository } from '../../repositories/local/indexedDbRepository';
import { isFirebaseConfigured } from '../auth/authService';
import { firebaseSyncAdapter } from '../../repositories/remote/firebaseRepository';

export async function getCurrentSyncStatus(user: AuthUser): Promise<SyncStatus> {
  const configured = isFirebaseConfigured();
  const pendingLocalChanges = await localRepository.getOutboxCount();

  if (!configured) {
    return {
      backendConfigured: false,
      mode: 'local_only',
      pendingLocalChanges,
      message:
        'Local-First IndexedDB active. Cloud sync is architected and activates automatically once Firebase credentials are configured.',
    };
  }

  if (user.mode !== 'firebase_auth') {
    return {
      backendConfigured: true,
      mode: 'cloud_ready_unauthenticated',
      pendingLocalChanges,
      message: 'Cloud backend configured. Sign in to synchronize local records across devices.',
    };
  }

  return {
    backendConfigured: true,
    mode: firebaseSyncAdapter.isReady() ? 'cloud_synced' : 'sync_error',
    lastSyncedAt: new Date().toISOString(),
    pendingLocalChanges,
    message: 'Connected to cloud account.',
  };
}
