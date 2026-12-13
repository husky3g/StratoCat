import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { ACCESSORY_MAP, SKIN_MAP, WORLD_MAP } from '../data/skins';
import type {
  AccessoryId,
  LeaderboardEntry,
  SkinId,
  UserProfile,
  WorldThemeId,
} from '../types/game';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function sanitizeDisplayName(raw: string | null | undefined): string {
  const cleaned = (raw || 'Sky Jumper')
    .replace(/[^a-zA-Z0-9 _\-\.]/g, '')
    .trim()
    .slice(0, 32);
  return cleaned.length > 0 ? cleaned : 'Sky Jumper';
}

export function sanitizeSkinId(raw: string): SkinId {
  return raw in SKIN_MAP ? (raw as SkinId) : 'ginger_tabby';
}

export function sanitizeUnlockedSkins(list: unknown): SkinId[] {
  const validSet = new Set<SkinId>(['ginger_tabby', 'orange_cat']);
  if (Array.isArray(list)) {
    for (const item of list) {
      if (typeof item === 'string' && item in SKIN_MAP) {
        validSet.add(item as SkinId);
      }
    }
  }
  return Array.from(validSet).slice(0, 32);
}

export function sanitizeAccessoryId(raw: string): AccessoryId {
  return raw in ACCESSORY_MAP ? (raw as AccessoryId) : 'none';
}

export function sanitizeUnlockedAccessories(list: unknown): AccessoryId[] {
  const validSet = new Set<AccessoryId>(['none', 'party_cone']);
  if (Array.isArray(list)) {
    for (const item of list) {
      if (typeof item === 'string' && item in ACCESSORY_MAP) {
        validSet.add(item as AccessoryId);
      }
    }
  }
  return Array.from(validSet).slice(0, 32);
}

export function sanitizeWorldId(raw: string): WorldThemeId {
  return raw in WORLD_MAP ? (raw as WorldThemeId) : 'classic';
}

export function sanitizeUnlockedWorlds(list: unknown): WorldThemeId[] {
  const validSet = new Set<WorldThemeId>(['classic', 'spooky', 'medieval']);
  if (Array.isArray(list)) {
    for (const item of list) {
      if (typeof item === 'string' && item in WORLD_MAP) {
        validSet.add(item as WorldThemeId);
      }
    }
  }
  return Array.from(validSet).slice(0, 16);
}

export function subscribeAuth(
  cb: (user: User | null) => void,
): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function loadOrCreateUserProfile(
  user: User,
  localFallback: UserProfile,
): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      const mergedSkins = sanitizeUnlockedSkins([
        ...(Array.isArray(data.unlockedSkins) ? data.unlockedSkins : []),
        ...localFallback.unlockedSkins,
      ]);
      const mergedAccessories = sanitizeUnlockedAccessories([
        ...(Array.isArray(data.unlockedAccessories)
          ? data.unlockedAccessories
          : []),
        ...localFallback.unlockedAccessories,
      ]);
      const mergedWorlds = sanitizeUnlockedWorlds([
        ...(Array.isArray(data.unlockedWorlds) ? data.unlockedWorlds : []),
        ...localFallback.unlockedWorlds,
      ]);
      const mergedCoins = Math.max(
        0,
        Math.min(10000000, Math.max(Number(data.coins || 0), localFallback.coins)),
      );
      const mergedBest = Math.max(
        0,
        Math.min(
          1000000,
          Math.max(Number(data.bestAltitude || 0), localFallback.bestAltitude),
        ),
      );

      const rawSkin = sanitizeSkinId(
        String(data.selectedSkinId || localFallback.selectedSkinId),
      );
      const selectedSkinId = mergedSkins.includes(rawSkin)
        ? rawSkin
        : 'ginger_tabby';

      const rawAcc = sanitizeAccessoryId(
        String(data.selectedAccessoryId || localFallback.selectedAccessoryId),
      );
      const selectedAccessoryId = mergedAccessories.includes(rawAcc)
        ? rawAcc
        : 'none';

      const rawWorld = sanitizeWorldId(
        String(data.selectedWorldId || localFallback.selectedWorldId),
      );
      const selectedWorldId = mergedWorlds.includes(rawWorld)
        ? rawWorld
        : 'classic';

      const displayName = sanitizeDisplayName(
        String(data.displayName || user.displayName || localFallback.displayName),
      );

      const needsSchemaBackfill =
        typeof data.selectedAccessoryId !== 'string' ||
        !Array.isArray(data.unlockedAccessories) ||
        typeof data.selectedWorldId !== 'string' ||
        !Array.isArray(data.unlockedWorlds);

      if (
        needsSchemaBackfill ||
        mergedCoins > Number(data.coins || 0) ||
        mergedBest > Number(data.bestAltitude || 0) ||
        mergedSkins.length >
          (Array.isArray(data.unlockedSkins) ? data.unlockedSkins.length : 0) ||
        mergedAccessories.length >
          (Array.isArray(data.unlockedAccessories)
            ? data.unlockedAccessories.length
            : 0) ||
        mergedWorlds.length >
          (Array.isArray(data.unlockedWorlds) ? data.unlockedWorlds.length : 0)
      ) {
        await updateDoc(ref, {
          displayName,
          coins: Math.trunc(mergedCoins),
          bestAltitude: Math.trunc(mergedBest),
          selectedSkinId,
          unlockedSkins: mergedSkins,
          selectedAccessoryId,
          unlockedAccessories: mergedAccessories,
          selectedWorldId,
          unlockedWorlds: mergedWorlds,
          updatedAt: serverTimestamp(),
        });
      }

      return {
        uid: user.uid,
        displayName,
        coins: Math.trunc(mergedCoins),
        bestAltitude: Math.trunc(mergedBest),
        selectedSkinId,
        unlockedSkins: mergedSkins,
        selectedAccessoryId,
        unlockedAccessories: mergedAccessories,
        selectedWorldId,
        unlockedWorlds: mergedWorlds,
      };
    }

    // Create initial profile merging any guest progress
    const unlockedSkins = sanitizeUnlockedSkins(localFallback.unlockedSkins);
    const selectedSkinId = unlockedSkins.includes(localFallback.selectedSkinId)
      ? localFallback.selectedSkinId
      : 'ginger_tabby';

    const unlockedAccessories = sanitizeUnlockedAccessories(
      localFallback.unlockedAccessories,
    );
    const selectedAccessoryId = unlockedAccessories.includes(
      localFallback.selectedAccessoryId,
    )
      ? localFallback.selectedAccessoryId
      : 'none';

    const unlockedWorlds = sanitizeUnlockedWorlds(localFallback.unlockedWorlds);
    const selectedWorldId = unlockedWorlds.includes(
      localFallback.selectedWorldId,
    )
      ? localFallback.selectedWorldId
      : 'classic';

    const displayName = sanitizeDisplayName(
      user.displayName || localFallback.displayName,
    );
    const coins = Math.max(0, Math.min(10000000, Math.trunc(localFallback.coins)));
    const bestAltitude = Math.max(
      0,
      Math.min(1000000, Math.trunc(localFallback.bestAltitude)),
    );

    await setDoc(ref, {
      uid: user.uid,
      displayName,
      coins,
      bestAltitude,
      selectedSkinId,
      unlockedSkins,
      selectedAccessoryId,
      unlockedAccessories,
      selectedWorldId,
      unlockedWorlds,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      displayName,
      coins,
      bestAltitude,
      selectedSkinId,
      unlockedSkins,
      selectedAccessoryId,
      unlockedAccessories,
      selectedWorldId,
      unlockedWorlds,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== profile.uid) return;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const unlockedSkins = sanitizeUnlockedSkins(profile.unlockedSkins);
  const selectedSkinId = unlockedSkins.includes(profile.selectedSkinId)
    ? profile.selectedSkinId
    : 'ginger_tabby';

  const unlockedAccessories = sanitizeUnlockedAccessories(
    profile.unlockedAccessories,
  );
  const selectedAccessoryId = unlockedAccessories.includes(
    profile.selectedAccessoryId,
  )
    ? profile.selectedAccessoryId
    : 'none';

  const unlockedWorlds = sanitizeUnlockedWorlds(profile.unlockedWorlds);
  const selectedWorldId = unlockedWorlds.includes(profile.selectedWorldId)
    ? profile.selectedWorldId
    : 'classic';

  try {
    await updateDoc(ref, {
      displayName: sanitizeDisplayName(profile.displayName),
      coins: Math.max(0, Math.min(10000000, Math.trunc(profile.coins))),
      bestAltitude: Math.max(
        0,
        Math.min(1000000, Math.trunc(profile.bestAltitude)),
      ),
      selectedSkinId,
      unlockedSkins,
      selectedAccessoryId,
      unlockedAccessories,
      selectedWorldId,
      unlockedWorlds,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitLeaderboardEntry(params: {
  playerName: string;
  altitude: number;
  coinsCollected: number;
  skinId: SkinId;
  zone: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `leaderboard/${user.uid}`;
  const ref = doc(db, 'leaderboard', user.uid);
  const cleanName = sanitizeDisplayName(params.playerName || user.displayName);
  const cleanZone =
    params.zone.replace(/[^a-zA-Z0-9 _\-]/g, '').trim().slice(0, 32) ||
    'Sunlit Meadow';
  const altitude = Math.max(0, Math.min(1000000, Math.trunc(params.altitude)));
  const coinsCollected = Math.max(
    0,
    Math.min(1000000, Math.trunc(params.coinsCollected)),
  );
  const skinId = sanitizeSkinId(params.skinId);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        playerName: cleanName,
        altitude,
        coinsCollected,
        skinId,
        zone: cleanZone,
        visibility: 'public',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prevAlt = Number(existing.data().altitude || 0);
      if (altitude >= prevAlt) {
        await updateDoc(ref, {
          playerName: cleanName,
          altitude,
          coinsCollected,
          skinId,
          zone: cleanZone,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchTopLeaderboard(): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      where('altitude', '>=', 0),
      orderBy('altitude', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        playerName: String(data.playerName || 'Sky Jumper'),
        altitude: Number(data.altitude || 0),
        coinsCollected: Number(data.coinsCollected || 0),
        skinId: sanitizeSkinId(String(data.skinId || 'ginger_tabby')),
        zone: String(data.zone || 'Sunlit Meadow'),
        updatedAt: data.updatedAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
