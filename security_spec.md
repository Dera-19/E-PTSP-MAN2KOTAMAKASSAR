# Security Specification — E-PTSP MAN 2 Kota Makassar

## 1. Data Invariants
1. **Staff RBAC**: Only the bootstrapped admin (`deeraa384@gmail.com`, email verified) or verified Google accounts listed in `/staff/{staffId}` with `role == 'admin'` may manage staff accounts, templates, TTD config, outgoing letter requests, and incoming letter deletion/re-numbering.
2. **Public Incoming Letter Creation**: Any visitor may create a document in `/letters/{letterId}` only with `status == 'Menunggu Verifikasi'`, `tujuan == 'Admin TU'`, `keputusanStatus == 'NONE'`, `balasanAdminPesan == ''`, valid string sizes (`fileData <= 750000`), and `createdAt == request.time`. Public users can never read, list, update, or delete `/letters`.
3. **Public Outgoing Request Creation**: Any visitor may create a document in `/requests/{reqId}` only with `status == 'Menunggu Diproses'`, bounded string sizes (`buktiData <= 750000`), and `createdAt == request.time`. Public users can never read, list, update, or delete `/requests`.
4. **PII Isolation**: Phone numbers (`kontak`), addresses (`alamat`), attachments (`fileData`, `buktiData`), and staff emails are strictly restricted to authenticated, verified staff/admin accounts.
5. **Custom Templates**: `/templates/{templateId}` contains no PII and may be read publicly so the request form dropdown populates dynamically; only admins may create, update, or delete templates.
6. **Settings (`ttd_config`)**: Only verified staff may read `/settings/ttd_config`; only verified admins may update it.
7. **Immutable Fields**: `id` and `createdAt` cannot change after creation on any collection; `updatedAt` must always equal `request.time`.

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. Unauthenticated `list` on `/letters`.
2. Unauthenticated `get` on `/requests/RQ-123`.
3. Unauthenticated `create` on `/letters/SM-1` with forged `status: "Selesai"` and `keputusanStatus: "DISETUJUI"`.
4. Unauthenticated `create` on `/letters/SM-2` with shadow field `isVerified: true`.
5. Unauthenticated `create` on `/letters/SM-3` with spoofed `createdAt` timestamp not equal to `request.time`.
6. Unauthenticated `create` on `/requests/RQ-1` with forged `status: "Selesai / Sudah Dicetak"`.
7. Unauthenticated `create` on `/requests/RQ-2` with oversized `kontak` string (>30 chars).
8. Unauthenticated `create` on `/letters/SM-bad$id` with invalid characters in document ID.
9. Signed-in user with `email_verified: false` attempting `write` to `/settings/ttd_config`.
10. Signed-in `pejabat` (non-admin) attempting to create an admin record in `/staff/attacker_at_evil_dot_com`.
11. Signed-in `pejabat` attempting to modify `pengirim`, `kontak`, or `fileData` on `/letters/SM-1` (only disposition fields allowed).
12. Signed-in `pejabat` attempting to delete `/requests/RQ-1` or write to `/templates/TPL-1`.
