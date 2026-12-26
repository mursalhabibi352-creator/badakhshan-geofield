# Badakhshan GeoField — Security Specification

## 1. Data Invariants
1. Every document in `/poiNotes/{noteId}` and `/expeditionTracks/{trackId}` belongs strictly to a single verified Firebase Auth user identified by `ownerId == request.auth.uid`.
2. Users can only `get`, `list`, `create`, `update`, or `delete` their own documents (`resource.data.ownerId == request.auth.uid`).
3. `ownerId` and `createdAt` are immutable after document creation.
4. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
5. All document IDs (`noteId`, `trackId`) must match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
6. All string fields enforce explicit `min`/`max` `.size()` bounds matching `firebase-blueprint.json`.
7. `summaryPoints` in `/expeditionTracks` is strictly bounded to `<= 120` items to prevent document bloat / denial-of-wallet.
8. Only explicitly allowlisted keys are permitted on create (`hasAll` + `hasOnly`) and update (`affectedKeys().hasOnly(...)`).
9. Unauthenticated and unverified (`email_verified != true`) write requests are rejected.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated read/write**: Create `/poiNotes/p1` with `request.auth == null`.
2. **Unverified email write**: Create `/poiNotes/p2` with `email_verified: false`.
3. **Identity spoofing on create**: User `alice` creates `/poiNotes/p3` with `ownerId: "bob"`.
4. **Shadow field injection**: User `alice` creates `/poiNotes/p4` with extra key `"isVerified": true`.
5. **Cross-user read/list**: User `bob` lists `/poiNotes` without `where('ownerId', '==', 'bob')` or gets `alice`'s note.
6. **ID poisoning**: Create `/poiNotes/` with a 200-char ID or invalid characters (`../hack`).
7. **Oversized field notes**: Create `/poiNotes/p5` with `notes` string length `2500` (> 2000).
8. **Invalid category enum**: Create `/poiNotes/p6` with `category: "volcano"`.
9. **Spoofed timestamp**: Create `/poiNotes/p7` with client timestamp instead of `request.time`.
10. **Owner mutation on update**: User `alice` updates `/poiNotes/p1` attempting to change `ownerId` to `"bob"`.
11. **Value poisoning on update**: User `alice` updates `/poiNotes/p1` setting `elevationM: 99999` or `title: 12345`.
12. **Unbounded GPS track array**: Create `/expeditionTracks/t1` with `summaryPoints` length `500` (> 120).
