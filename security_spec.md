# AUTOCHRONICLE Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Admin Governance**: Only verified administrators (`request.auth.token.email_verified == true` and either bootstrapped admin email `rajeevkumar3934i@gmail.com` or an existing admin record in `/users/{uid}` with `role == 'admin'`) may create, update, or delete catalogue and pricing records (`countries`, `manufacturers`, `car_models`, `car_variants`, `price_records`, `exchange_rates`, `inflation_indices`, `data_sources`).
2. **PII Isolation**: `/users/{userId}` stores email and displayName PII and is strictly readable only by the document owner (`request.auth.uid == userId`) or a verified admin. Non-admins cannot list `/users`.
3. **No Self-Assigned Admin Escalation**: Standard users creating their own `/users/{uid}` profile are strictly restricted to `role == 'viewer'` and may never update `role`.
4. **Relational Consistency & Atomicity**:
   - A `car_model` cannot exist without an existing parent `manufacturer` (`existsAfter`).
   - A `car_variant` cannot exist without existing parent `manufacturer` and `car_model` (`existsAfter`).
   - A `price_record` cannot exist without existing `manufacturer`, `car_model`, `car_variant`, `country`, and `data_source` (`existsAfter`).
5. **Temporal Integrity & Immutability**: `createdAt` must equal `request.time` on creation and remain immutable (`incoming().createdAt == existing().createdAt`) on updates; `updatedAt` must equal `request.time`.
6. **Public Catalogue Query Enforcement**: Every public collection document enforces `visibility == 'public'` and `allow list` validates `resource.data.visibility == 'public'` with bounded query size.
7. **Payload & Path Hardening**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), every string enforces explicit `.size()` bounds, and every create/update strictly enforces `hasOnly` key allowlists.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)

1. **Unauthenticated Price Injection** (`create /price_records/evil_1` with `auth: null`):
   `{"manufacturerId":"toyota","modelId":"toyota_corolla","variantId":"corolla_base_sedan","countryId":"US","year":2024,"recordDate":"2024-01-01","priceAmount":1,"currencyCode":"USD","priceType":"msrp_base","dataQuality":"actual_recorded","verified":true,"sourceId":"src_oem_global","notes":"hack","isDemoData":false,"createdBy":"anon","visibility":"public"}`
2. **Self-Assigned Admin Role Escalation** (`create /users/attacker_uid` by non-admin):
   `{"uid":"attacker_uid","email":"attacker@example.com","displayName":"Attacker","role":"admin"}`
3. **Role Mutation Shadow Update** (`update /users/attacker_uid` by owner changing `role` to `'admin'`):
   `{"role":"admin"}`
4. **Unverified Email Admin Spoof** (`create /manufacturers/fake` with admin email but `email_verified: false`):
   `{"name":"FakeMotors","countryOfOrigin":"Nowhere","foundedYear":2020,"segment":"Luxury","description":"spoof","visibility":"public"}`
5. **Cross-User PII Read** (`get /users/victim_uid` by authenticated `other_uid`):
   Must fail PII isolation check.
6. **Blanket User Directory Scraping** (`list /users` by standard authenticated user):
   Must fail as non-admins cannot list `/users`.
7. **Shadow Ghost Field Injection on Price Record** (`create /price_records/ghost_1` by admin with undeclared `secretBackdoor: true`):
   `{"secretBackdoor":true,"manufacturerId":"toyota","priceAmount":25000}`
8. **Orphaned Price Record (Missing Parent Model/Source)** (`create /price_records/orphan_1` pointing to non-existent `modelId: "nonexistent_car"`):
   Must fail `existsAfter()` relational integrity gate.
9. **Path ID Poisoning (1.5KB Junk ID)** (`create /manufacturers/<1500-char-junk>`):
   Must fail `isValidId()` check (`<= 128` chars & regex).
10. **Value Poisoning on Update (Invalid Price Type / Oversized String)** (`update /price_records/pr_1` with `notes` > 400 chars or `priceType: "black_market"`):
    Must fail `isValidPriceRecord(incoming())` validation helper.
11. **Backdated Timestamp Forgery** (`create /countries/XX` with client-forged `createdAt: "1999-01-01"` instead of `request.time`):
    Must fail temporal integrity check `incoming().createdAt == request.time`.
12. **Immutable Field Tampering (`createdBy` / `createdAt` alteration on update)** (`update /price_records/pr_1` changing `createdBy` to another UID):
    Must fail `affectedKeys().hasOnly(...)` and immutability gate.
