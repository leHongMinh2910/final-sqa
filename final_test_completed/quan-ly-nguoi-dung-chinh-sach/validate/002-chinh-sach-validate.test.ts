import { validateCreatePolicy } from '@/lib/validators/policy';

describe('Quan ly chinh sach - validate - khong can DB rollback', () => {
  it('TC_CS_VALIDATE_001 - validateCreatePolicy hop le voi PER_DAY khong bao loi', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({
      id: 'LATE_RETURN',
      name: 'Late return fee',
      amount: '5000',
      unit: 'PER_DAY',
      isDeleted: false,
    });

    expect(result.errors).toEqual({});
    expect(result.firstError).toBeNull();
  });

  it('TC_CS_VALIDATE_002 - validateCreatePolicy bao loi khi id rong', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({ id: '   ', name: 'Late return fee', amount: '5000', unit: 'PER_DAY', isDeleted: false });

    expect(result.errors.id).toBe('Policy ID is required');
    expect(result.firstError).toBe('Policy ID is required');
  });

  it('TC_CS_VALIDATE_003 - validateCreatePolicy bao loi khi amount am', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({ id: 'LATE_RETURN', name: 'Late return fee', amount: '-1', unit: 'PER_DAY', isDeleted: false });

    expect(result.errors.amount).toBe('Amount must be greater than or equal to 0');
    expect(result.firstError).toBe('Amount must be greater than or equal to 0');
  });

  it('TC_CS_VALIDATE_004 - validateCreatePolicy bao loi khi id ngan hon 2 ky tu', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({ id: 'A', name: 'Late return fee', amount: '5000', unit: 'PER_DAY', isDeleted: false });

    expect(result.errors.id).toBe('Policy ID must be at least 2 characters');
    expect(result.firstError).toBe('Policy ID must be at least 2 characters');
  });

  it('TC_CS_VALIDATE_005 - validateCreatePolicy bao loi khi name rong', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({ id: 'LATE_RETURN', name: '   ', amount: '5000', unit: 'PER_DAY', isDeleted: false });

    expect(result.errors.name).toBe('Policy name is required');
    expect(result.firstError).toBe('Policy name is required');
  });

  it('TC_CS_VALIDATE_006 - validateCreatePolicy bao loi khi amount khong phai so', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({ id: 'LATE_RETURN', name: 'Late return fee', amount: 'abc', unit: 'PER_DAY', isDeleted: false });

    expect(result.errors.amount).toBe('Amount must be a valid number');
    expect(result.firstError).toBe('Amount must be a valid number');
  });

  it('TC_CS_VALIDATE_007 - validateCreatePolicy bao loi khi FIXED vuot 100 phan tram', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({ id: 'DAMAGED_BOOK', name: 'Damaged book fee', amount: '101', unit: 'FIXED', isDeleted: false });

    expect(result.errors.amount).toBe('Percentage must be less than or equal to 100');
    expect(result.firstError).toBe('Percentage must be less than or equal to 100');
  });

  it('TC_CS_VALIDATE_008 - validateCreatePolicy bao loi khi PER_DAY vuot gioi han', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({ id: 'LATE_RETURN', name: 'Late return fee', amount: '1000000001', unit: 'PER_DAY', isDeleted: false });

    expect(result.errors.amount).toBe('Amount must be less than 1,000,000,000');
    expect(result.firstError).toBe('Amount must be less than 1,000,000,000');
  });

  it('TC_CS_VALIDATE_009 - validateCreatePolicy bao loi khi unit khong hop le', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({ id: 'LATE_RETURN', name: 'Late return fee', amount: '5000', unit: 'MONTHLY' as never, isDeleted: false });

    expect(result.errors.unit).toBe('Unit must be either FIXED or PER_DAY');
    expect(result.firstError).toBe('Unit must be either FIXED or PER_DAY');
  });
});
