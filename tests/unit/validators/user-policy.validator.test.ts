import {
  CreateUserFormState,
  validateCreateUser,
  validateUpdateUser,
} from '@/lib/validators/user';
import { validateCreatePolicy } from '@/lib/validators/policy';
import { Role, UserStatus } from '@prisma/client';

const validUser: CreateUserFormState = {
  fullName: 'Nguyen Van A',
  email: 'a@example.com',
  password: 'secret123',
  confirmPassword: 'secret123',
  phoneNumber: '0900000000',
  address: 'Ha Noi',
  role: Role.READER,
  status: UserStatus.ACTIVE,
};

describe('unit/validators - user validator', () => {
  it('TC_VAL_USER_001 - validateCreateUser accepts valid input', () => {
    expect(validateCreateUser(validUser)).toEqual({ errors: {}, firstError: null });
  });

  it.each([
    ['TC_VAL_USER_002', { fullName: '' }, 'fullName'],
    ['TC_VAL_USER_003', { fullName: 'A' }, 'fullName'],
    ['TC_VAL_USER_004', { email: 'invalid-email' }, 'email'],
    ['TC_VAL_USER_005', { password: '12345', confirmPassword: '12345' }, 'password'],
    ['TC_VAL_USER_006', { confirmPassword: 'not-match' }, 'confirmPassword'],
    ['TC_VAL_USER_007', { phoneNumber: 'abc-0900' }, 'phoneNumber'],
    ['TC_VAL_USER_008', { phoneNumber: '1'.repeat(21) }, 'phoneNumber'],
    ['TC_VAL_USER_009', { address: 'x'.repeat(501) }, 'address'],
  ])('%s - validateCreateUser rejects invalid field %s', (_id, patch, field) => {
    const result = validateCreateUser({ ...validUser, ...patch });

    expect(result.errors).toHaveProperty(field);
    expect(result.firstError).toBeTruthy();
  });

  it('TC_VAL_USER_010 - validateUpdateUser accepts partial valid update', () => {
    expect(validateUpdateUser({ fullName: 'Tran Thi B' })).toEqual({
      errors: {},
      firstError: null,
    });
  });

  it.each([
    ['TC_VAL_USER_011', { fullName: '' }, 'fullName'],
    ['TC_VAL_USER_012', { email: 'bad-email' }, 'email'],
    ['TC_VAL_USER_013', { phoneNumber: '@@@' }, 'phoneNumber'],
    ['TC_VAL_USER_014', { address: 'x'.repeat(501) }, 'address'],
  ])('%s - validateUpdateUser rejects invalid field %s', (_id, patch, field) => {
    const result = validateUpdateUser(patch);

    expect(result.errors).toHaveProperty(field);
    expect(result.firstError).toBeTruthy();
  });
});

describe('unit/validators - policy validator', () => {
  const validPolicy = {
    id: 'LATE_RETURN',
    name: 'Late return',
    amount: '5000',
    unit: 'PER_DAY' as const,
    isDeleted: false,
  };

  it('TC_VAL_POLICY_001 - validateCreatePolicy accepts valid PER_DAY policy', () => {
    expect(validateCreatePolicy(validPolicy)).toEqual({ errors: {}, firstError: null });
  });

  it('TC_VAL_POLICY_002 - validateCreatePolicy accepts FIXED percent at upper boundary 100', () => {
    expect(validateCreatePolicy({ ...validPolicy, unit: 'FIXED', amount: '100' })).toEqual({
      errors: {},
      firstError: null,
    });
  });

  it.each([
    ['TC_VAL_POLICY_003', { id: '' }, 'id'],
    ['TC_VAL_POLICY_004', { id: 'A' }, 'id'],
    ['TC_VAL_POLICY_005', { name: '' }, 'name'],
    ['TC_VAL_POLICY_006', { name: 'A' }, 'name'],
    ['TC_VAL_POLICY_007', { amount: '' }, 'amount'],
    ['TC_VAL_POLICY_008', { amount: 'abc' }, 'amount'],
    ['TC_VAL_POLICY_009', { amount: '-1' }, 'amount'],
    ['TC_VAL_POLICY_010', { unit: 'FIXED' as const, amount: '101' }, 'amount'],
    ['TC_VAL_POLICY_011', { unit: 'PER_DAY' as const, amount: '1000000001' }, 'amount'],
    ['TC_VAL_POLICY_012', { unit: 'BAD' as 'FIXED' }, 'unit'],
  ])('%s - validateCreatePolicy rejects invalid field %s', (_id, patch, field) => {
    const result = validateCreatePolicy({ ...validPolicy, ...patch });

    expect(result.errors).toHaveProperty(field);
    expect(result.firstError).toBeTruthy();
  });
});
