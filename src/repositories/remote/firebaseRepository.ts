import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  deleteDoc,
} from 'firebase/firestore';
import { getFirebaseServices } from '../../services/auth/authService';
import { DiaryEntry, HydrationEntry, MealPlanEntry, Recipe, UserProfile } from '../../types/nutrition';

/**
 * Cloud-ready Firestore adapter.
 * Architected for scoped per-user subcollections (/users/{uid}/...) matching firestore.rules.
 * Remains inactive unless VITE_FIREBASE_* credentials are provided and user is authenticated.
 */
export class FirebaseSyncAdapter {
  isReady(): boolean {
    const svc = getFirebaseServices();
    return Boolean(svc && svc.auth.currentUser);
  }

  async pushProfile(uid: string, profile: UserProfile): Promise<void> {
    const svc = getFirebaseServices();
    if (!svc || !svc.auth.currentUser || svc.auth.currentUser.uid !== uid) {
      throw new Error('Authenticated Firebase session required for cloud profile sync.');
    }
    await setDoc(
      doc(svc.db, 'users', uid),
      {
        ...profile,
        syncedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  async pushDiaryEntry(uid: string, entry: DiaryEntry): Promise<void> {
    const svc = getFirebaseServices();
    if (!svc || !svc.auth.currentUser || svc.auth.currentUser.uid !== uid) return;
    await setDoc(doc(svc.db, 'users', uid, 'diaryEntries', entry.id), entry, { merge: true });
  }

  async deleteDiaryEntry(uid: string, entryId: string): Promise<void> {
    const svc = getFirebaseServices();
    if (!svc || !svc.auth.currentUser || svc.auth.currentUser.uid !== uid) return;
    await deleteDoc(doc(svc.db, 'users', uid, 'diaryEntries', entryId));
  }

  async pullRecentDiaryEntries(uid: string, maxCount = 200): Promise<DiaryEntry[]> {
    const svc = getFirebaseServices();
    if (!svc || !svc.auth.currentUser || svc.auth.currentUser.uid !== uid) return [];
    const q = query(collection(svc.db, 'users', uid, 'diaryEntries'), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as DiaryEntry);
  }

  async pushRecipe(uid: string, recipe: Recipe): Promise<void> {
    const svc = getFirebaseServices();
    if (!svc || !svc.auth.currentUser || svc.auth.currentUser.uid !== uid) return;
    await setDoc(doc(svc.db, 'users', uid, 'recipes', recipe.id), recipe, { merge: true });
  }

  async pushMealPlan(uid: string, plan: MealPlanEntry): Promise<void> {
    const svc = getFirebaseServices();
    if (!svc || !svc.auth.currentUser || svc.auth.currentUser.uid !== uid) return;
    await setDoc(doc(svc.db, 'users', uid, 'mealPlans', plan.id), plan, { merge: true });
  }

  async pushHydration(uid: string, entry: HydrationEntry): Promise<void> {
    const svc = getFirebaseServices();
    if (!svc || !svc.auth.currentUser || svc.auth.currentUser.uid !== uid) return;
    await setDoc(doc(svc.db, 'users', uid, 'hydration', entry.id), entry, { merge: true });
  }
}

export const firebaseSyncAdapter = new FirebaseSyncAdapter();
