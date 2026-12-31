# Security Spec — Kitchen Helper Firestore Rules

## 1. Data Invariants
- Setiap dokumen operasional (`stock_items`, `orders`, `prep_tasks`, `attendance`, `food_wastes`, `expenses`, `kitchen_config`) wajib terikat ke `ownerId == request.auth.uid` atau admin terverifikasi (`aaanshariii@gmail.com`).
- Data profil di `/users/{userId}` hanya bisa dibaca dan diubah oleh pemilik akun (`userId == request.auth.uid`) atau admin. Tidak ada pembacaan blanket `isSignedIn()`.
- Seluruh field string memiliki batas panjang `.size() <= MAX` sesuai `firebase-blueprint.json`.
- ID dokumen harus memenuhi `^[a-zA-Z0-9_\-]+$` dan panjang `<= 128`.
- Tidak ada ghost field / shadow field yang diizinkan pada operasi `create` maupun `update`.
- Pengguna tidak dapat mengangkat dirinya sendiri sebagai `admin` atau memodifikasi `ownerId` setelah dokumen dibuat.

## 2. Dirty Dozen Attack Vectors (Must Reject)
1. Unauthenticated read/write to `/stock_items/*`
2. Unauthenticated list of `/orders`
3. User A reading User B's `/users/{userB}` PII email
4. User A creating `/stock_items` with `ownerId: userB`
5. User A injecting shadow field `isAdmin: true` into `/users/{userA}`
6. User A modifying `ownerId` during `update` on `/orders/{id}`
7. Injecting 1MB string into `name` or `notes`
8. Injecting invalid status `"hacked"` into `/orders/{id}`
9. Unverified admin email spoofing (`email_verified: false`)
10. Document ID poisoning with path/special characters or >128 chars
11. Negative `amount` or `unitCost` in `/expenses`
12. Deleting another user's `/attendance/{id}` record
