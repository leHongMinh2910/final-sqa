import { validateCreatePolicy } from '@/lib/validators/policy';

const validPolicyInput = {
  id: 'LATE_RETURN',
  name: 'Late return fee',
  amount: '5000',
  unit: 'PER_DAY' as const,
  isDeleted: false,
};

describe('Quan ly chinh sach - validate - khong can DB rollback', () => {
  it('TC_CS_VALIDATE_001 - validateCreatePolicy them chinh sach hop le voi PER_DAY khong bao loi', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy(validPolicyInput);

    expect(result.errors).toEqual({});
    expect(result.firstError).toBeNull();
  });

  it('TC_CS_VALIDATE_002 - validateCreatePolicy bao loi nhom id khong hop le', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const cases = [
      { id: '   ', message: 'Policy ID is required' },
      { id: 'A', message: 'Policy ID must be at least 2 characters' },
      { id: 'A'.repeat(51), message: 'Policy ID must be less than 50 characters' },
    ];

    for (const item of cases) {
      const result = validateCreatePolicy({ ...validPolicyInput, id: item.id });
      expect(result.errors.id).toBe(item.message);
      expect(result.firstError).toBe(item.message);
    }
  });

  it('TC_CS_VALIDATE_003 - validateCreatePolicy bao loi nhom name khong hop le', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const cases = [
      { name: '   ', message: 'Policy name is required' },
      { name: 'A', message: 'Policy name must be at least 2 characters' },
      { name: 'A'.repeat(201), message: 'Policy name must be less than 200 characters' },
    ];

    for (const item of cases) {
      const result = validateCreatePolicy({ ...validPolicyInput, name: item.name });
      expect(result.errors.name).toBe(item.message);
      expect(result.firstError).toBe(item.message);
    }
  });

  it('TC_CS_VALIDATE_004 - validateCreatePolicy bao loi nhom amount khong hop le', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const cases = [
      { amount: '-1', unit: 'PER_DAY' as const, message: 'Amount must be greater than or equal to 0' },
      { amount: 'abc', unit: 'PER_DAY' as const, message: 'Amount must be a valid number' },
      { amount: '101', unit: 'FIXED' as const, message: 'Percentage must be less than or equal to 100' },
      { amount: '1000000001', unit: 'PER_DAY' as const, message: 'Amount must be less than 1,000,000,000' },
      { amount: '   ', unit: 'PER_DAY' as const, message: 'Amount is required' },
    ];

    for (const item of cases) {
      const result = validateCreatePolicy({ ...validPolicyInput, amount: item.amount, unit: item.unit });
      expect(result.errors.amount).toBe(item.message);
      expect(result.firstError).toBe(item.message);
    }
  });

  it('TC_CS_VALIDATE_005 - validateCreatePolicy bao loi khi unit khong hop le', () => {
    // Ham test: validateCreatePolicy()
    // Duong dan ham: src/lib/validators/policy.ts
    const result = validateCreatePolicy({ ...validPolicyInput, unit: 'MONTHLY' as never });

    expect(result.errors.unit).toBe('Unit must be either FIXED or PER_DAY');
    expect(result.firstError).toBe('Unit must be either FIXED or PER_DAY');
  });
});
