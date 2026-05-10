import { validateCreateUser, validateUpdateUser } from '@/lib/validators/user';
import { Role, UserStatus } from '@prisma/client';

const validCreateUserInput = {
  fullName: 'Nguyen Van A',
  email: 'valid@example.com',
  password: 'FinalTest@123',
  confirmPassword: 'FinalTest@123',
  phoneNumber: '0901234567',
  address: 'Ha Noi',
  role: Role.READER,
  status: UserStatus.ACTIVE,
};

describe('Quan ly nguoi dung - validate - khong can DB rollback', () => {
  it('TC_ND_VALIDATE_001 - validateCreateUser hop le khong bao loi', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateCreateUser(validCreateUserInput);

    expect(result.errors).toEqual({});
    expect(result.firstError).toBeNull();
  });

  it('TC_ND_VALIDATE_002 - validateCreateUser bao loi nhom fullName khong hop le', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const cases = [
      { fullName: '   ', message: 'Full name is required' },
      { fullName: 'A', message: 'Full name must be at least 2 characters' },
      { fullName: 'A'.repeat(101), message: 'Full name must be less than 100 characters' },
    ];

    for (const item of cases) {
      const result = validateCreateUser({ ...validCreateUserInput, fullName: item.fullName });
      expect(result.errors.fullName).toBe(item.message);
      expect(result.firstError).toBe(item.message);
    }
  });

  it('TC_ND_VALIDATE_003 - validateCreateUser bao loi nhom email va phone khong hop le', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const invalidEmail = validateCreateUser({ ...validCreateUserInput, email: 'email-sai' });
    const invalidPhone = validateCreateUser({ ...validCreateUserInput, phoneNumber: '09abc123' });
    const tooLongPhone = validateCreateUser({ ...validCreateUserInput, phoneNumber: '0'.repeat(21) });

    expect(invalidEmail.errors.email).toBe('Invalid email format');
    expect(invalidEmail.firstError).toBe('Invalid email format');
    expect(invalidPhone.errors.phoneNumber).toBe('Invalid phone number format');
    expect(invalidPhone.firstError).toBe('Invalid phone number format');
    expect(tooLongPhone.errors.phoneNumber).toBe('Phone number must be less than 20 characters');
    expect(tooLongPhone.firstError).toBe('Phone number must be less than 20 characters');
  });

  it('TC_ND_VALIDATE_004 - validateCreateUser bao loi nhom password va confirmPassword khong hop le', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const cases = [
      { password: '12345', confirmPassword: '12345', field: 'password', message: 'Password must be at least 6 characters' },
      { password: '', confirmPassword: '', field: 'password', message: 'Password is required' },
      { password: 'A'.repeat(51), confirmPassword: 'A'.repeat(51), field: 'password', message: 'Password must be less than 50 characters' },
      { password: 'FinalTest@123', confirmPassword: 'KhacMatKhau@123', field: 'confirmPassword', message: 'Passwords do not match' },
      { password: 'FinalTest@123', confirmPassword: '', field: 'confirmPassword', message: 'Please confirm your password' },
    ];

    for (const item of cases) {
      const result = validateCreateUser({
        ...validCreateUserInput,
        password: item.password,
        confirmPassword: item.confirmPassword,
      });
      expect(result.errors[item.field as 'password' | 'confirmPassword']).toBe(item.message);
      expect(result.firstError).toBe(item.message);
    }
  });

  it('TC_ND_VALIDATE_005 - validateUpdateUser hop le khi chi cap nhat email', () => {
    // Ham test: validateUpdateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateUpdateUser({ email: 'update@example.com' });

    expect(result.errors).toEqual({});
    expect(result.firstError).toBeNull();
  });

  it('TC_ND_VALIDATE_006 - validateUpdateUser bao loi nhom fullName va address khong hop le', () => {
    // Ham test: validateUpdateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const cases = [
      { input: { fullName: 'A' }, field: 'fullName', message: 'Full name must be at least 2 characters' },
      { input: { fullName: '   ' }, field: 'fullName', message: 'Full name is required' },
      { input: { fullName: 'A'.repeat(101) }, field: 'fullName', message: 'Full name must be less than 100 characters' },
      { input: { address: 'A'.repeat(501) }, field: 'address', message: 'Address must be less than 500 characters' },
    ];

    for (const item of cases) {
      const result = validateUpdateUser(item.input);
      expect(result.errors[item.field as 'fullName' | 'address']).toBe(item.message);
      expect(result.firstError).toBe(item.message);
    }
  });

  it('TC_ND_VALIDATE_007 - validateUpdateUser bao loi nhom email khong hop le', () => {
    // Ham test: validateUpdateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const emptyEmail = validateUpdateUser({ email: '   ' });
    const invalidEmail = validateUpdateUser({ email: 'email-sai' });

    expect(emptyEmail.errors.email).toBe('Email is required');
    expect(emptyEmail.firstError).toBe('Email is required');
    expect(invalidEmail.errors.email).toBe('Invalid email format');
    expect(invalidEmail.firstError).toBe('Invalid email format');
  });

  it('TC_ND_VALIDATE_008 - validateUpdateUser bao loi nhom phone khong hop le', () => {
    // Ham test: validateUpdateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const invalidPhone = validateUpdateUser({ phoneNumber: '09abc123' });
    const tooLongPhone = validateUpdateUser({ phoneNumber: '0'.repeat(21) });

    expect(invalidPhone.errors.phoneNumber).toBe('Invalid phone number format');
    expect(invalidPhone.firstError).toBe('Invalid phone number format');
    expect(tooLongPhone.errors.phoneNumber).toBe('Phone number must be less than 20 characters');
    expect(tooLongPhone.firstError).toBe('Phone number must be less than 20 characters');
  });
});
