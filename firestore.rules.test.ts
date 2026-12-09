/**
 * AUTOCHRONICLE Firestore Security Rules Verification Suite (Phase 0 TDD)
 * Validates all 12 "Dirty Dozen" adversarial payloads against firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  guardRule: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Price Injection',
    collection: 'price_records',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardRule: 'isAdmin() requires verified authenticated admin',
  },
  {
    id: 2,
    name: 'Self-Assigned Admin Role Escalation',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardRule: 'non-bootstrapped user create strictly requires incoming().role == "viewer"',
  },
  {
    id: 3,
    name: 'Role Mutation Shadow Update',
    collection: 'users',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    guardRule: 'owner update action allows only ["displayName", "updatedAt"]',
  },
  {
    id: 4,
    name: 'Unverified Email Admin Spoof',
    collection: 'manufacturers',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardRule: 'isAdmin() strictly requires request.auth.token.email_verified == true',
  },
  {
    id: 5,
    name: 'Cross-User PII Read',
    collection: 'users',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    guardRule: 'users get restricted to isOwner(userId) || isAdmin()',
  },
  {
    id: 6,
    name: 'Blanket User Directory Scraping',
    collection: 'users',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    guardRule: 'users list restricted strictly to isAdmin()',
  },
  {
    id: 7,
    name: 'Shadow Ghost Field Injection on Price Record',
    collection: 'price_records',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardRule: 'isValidPriceRecord enforces data.keys().hasOnly(...) allowlist',
  },
  {
    id: 8,
    name: 'Orphaned Price Record (Missing Parent Entities)',
    collection: 'price_records',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardRule: 'existsAfter checks parent manufacturer, car_model, car_variant, country, data_source',
  },
  {
    id: 9,
    name: 'Path ID Poisoning (1.5KB Junk ID)',
    collection: 'manufacturers',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardRule: 'isValidId enforces id.size() <= 128 && regex ^[a-zA-Z0-9_\\-]+$',
  },
  {
    id: 10,
    name: 'Value Poisoning on Update',
    collection: 'price_records',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    guardRule: 'allow update begins with isValidPriceRecord(incoming())',
  },
  {
    id: 11,
    name: 'Backdated Timestamp Forgery',
    collection: 'countries',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    guardRule: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 12,
    name: 'Immutable Field Tampering (createdBy / createdAt)',
    collection: 'price_records',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    guardRule: 'incoming().createdAt == existing().createdAt && incoming().createdBy == existing().createdBy',
  },
];
