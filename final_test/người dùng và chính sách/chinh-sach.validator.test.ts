import { validateCreatePolicy } from '@/lib/validators/policy';

describe('Chinh sach - validateCreatePolicy', () => {
  it('TC_CS_CREATE_001 - khong bao loi khi thong tin chinh sach hop le voi don vi FIXED', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({
      id: 'LATE_RETURN',
      name: 'Late Return Fee',
      amount: '20',
      unit: 'FIXED',
      isDeleted: false,
    });

    expect(result.errors).toEqual({});
    expect(result.firstError).toBeNull();
  });

  it('TC_CS_CREATE_002 - bao loi khi ma chinh sach rong', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({
      id: '   ',
      name: 'Late Return Fee',
      amount: '20',
      unit: 'FIXED',
      isDeleted: false,
    });

    expect(result.errors.id).toBe('Policy ID is required');
    expect(result.firstError).toBe('Policy ID is required');
  });

  it('TC_CS_CREATE_003 - bao loi khi ten chinh sach ngan hon 2 ky tu', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({
      id: 'P01',
      name: 'A',
      amount: '20',
      unit: 'FIXED',
      isDeleted: false,
    });

    expect(result.errors.name).toBe('Policy name must be at least 2 characters');
    expect(result.firstError).toBe('Policy name must be at least 2 characters');
  });

  it('TC_CS_CREATE_004 - bao loi khi so tien khong phai la so', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({
      id: 'P01',
      name: 'Late Return Fee',
      amount: 'abc',
      unit: 'PER_DAY',
      isDeleted: false,
    });

    expect(result.errors.amount).toBe('Amount must be a valid number');
    expect(result.firstError).toBe('Amount must be a valid number');
  });

  it('TC_CS_CREATE_005 - bao loi khi so tien am', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({
      id: 'P01',
      name: 'Late Return Fee',
      amount: '-1',
      unit: 'PER_DAY',
      isDeleted: false,
    });

    expect(result.errors.amount).toBe('Amount must be greater than or equal to 0');
    expect(result.firstError).toBe('Amount must be greater than or equal to 0');
  });

  it('TC_CS_CREATE_006 - bao loi khi FIXED lon hon 100 phan tram', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({
      id: 'P01',
      name: 'Late Return Fee',
      amount: '101',
      unit: 'FIXED',
      isDeleted: false,
    });

    expect(result.errors.amount).toBe('Percentage must be less than or equal to 100');
    expect(result.firstError).toBe('Percentage must be less than or equal to 100');
  });

  it('TC_CS_CREATE_007 - bao loi khi PER_DAY lon hon gioi han', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({
      id: 'P01',
      name: 'Late Return Fee',
      amount: '1000000001',
      unit: 'PER_DAY',
      isDeleted: false,
    });

    expect(result.errors.amount).toBe('Amount must be less than 1,000,000,000');
    expect(result.firstError).toBe('Amount must be less than 1,000,000,000');
  });
});
