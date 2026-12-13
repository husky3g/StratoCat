# StratoCat Firestore Security Specification

## 1. Data Invariants
1. **User Profile Ownership**: A `/users/{userId}` document can only be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId`. User listing is strictly denied.
2. **Leaderboard Integrity**: Each `/leaderboard/{entryId}` document is keyed by `request.auth.uid` (`entryId == request.auth.uid`), preventing spoofed multi-entry flooding. High scores (`altitude`) are monotonically non-decreasing (`incoming().altitude >= existing().altitude`).
3. **Zero PII Exposure**: Public leaderboard entries never store email addresses, phone numbers, or auth provider metadata. Only sanitized display names, altitude, coins collected, skin ID, and zone are stored.
4. **Temporal & Immutable Integrity**: `uid` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.

## 2. Adversarial "Dirty Dozen" Payloads
1. Unauthenticated write to `/users/user123` -> `PERMISSION_DENIED`.
2. Unverified email (`email_verified: false`) creating `/leaderboard/user123` -> `PERMISSION_DENIED`.
3. Cross-user profile overwrite (`/users/victim` signed in as `attacker`) -> `PERMISSION_DENIED`.
4. Shadow/ghost field injection (`isAdmin: true`) on `/users/user123` -> `PERMISSION_DENIED` via `hasOnly`.
5. Negative coin balance (`coins: -500`) on `/users/user123` -> `PERMISSION_DENIED`.
6. Unbounded or invalid skin array (`unlockedSkins: ['hacked_skin']` or 25 elements) -> `PERMISSION_DENIED`.
7. Client-forged timestamp (`createdAt: '2020-01-01'`) -> `PERMISSION_DENIED` (`== request.time`).
8. Leaderboard score spoofing under another UID (`entryId != request.auth.uid`) -> `PERMISSION_DENIED`.
9. Score downgrade or tampering (`altitude < existing().altitude`) -> `PERMISSION_DENIED`.
10. Oversized 10KB `playerName` or invalid characters (`<script>`) -> `PERMISSION_DENIED` via regex & `.size() <= 32`.
11. Unbounded leaderboard list query (`limit > 50` or missing `visibility == 'public'`) -> `PERMISSION_DENIED`.
12. Deleting `/leaderboard/{uid}` or `/users/{uid}` -> `PERMISSION_DENIED`.
