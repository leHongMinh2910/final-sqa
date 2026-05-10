import { validateCreateUser, validateUpdateUser } from '@/lib/validators/user';
import { Role, UserStatus } from '@prisma/client';

describe('Quan ly nguoi dung - validate - khong can DB rollback', () => {
  it('TC_ND_VALIDATE_001 - validateCreateUser hop le khong bao loi', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateCreateUser({
      fullName: 'Nguyen Van A',
      email: 'valid@example.com',
      password: 'FinalTest@123',
      confirmPassword: 'FinalTest@123',
      phoneNumber: '0901234567',
      address: 'Ha Noi',
      role: Role.READER,
      status: UserStatus.ACTIVE,
    });

    expect(result.errors).toEqual({});
    expect(result.firstError).toBeNull();
  });

  it('TC_ND_VALIDATE_002 - validateCreateUser bao loi khi email sai dinh dang', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateCreateUser({
      fullName: 'Nguyen Van A',
      email: 'email-sai',
      password: 'FinalTest@123',
      confirmPassword: 'FinalTest@123',
      phoneNumber: '0901234567',
      address: 'Ha Noi',
      role: Role.READER,
      status: UserStatus.ACTIVE,
    });

    expect(result.errors.email).toBe('Invalid email format');
    expect(result.firstError).toBe('Invalid email format');
  });

  it('TC_ND_VALIDATE_003 - validateUpdateUser bao loi khi dia chi qua dai', () => {
    // Ham test: validateUpdateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateUpdateUser({ address: 'A'.repeat(501) });

    expect(result.errors.address).toBe('Address must be less than 500 characters');
    expect(result.firstError).toBe('Address must be less than 500 characters');
  });

  it('TC_ND_VALIDATE_004 - validateCreateUser bao loi khi fullName rong', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateCreateUser({
      fullName: '   ',
      email: 'valid@example.com',
      password: 'FinalTest@123',
      confirmPassword: 'FinalTest@123',
      phoneNumber: '0901234567',
      address: 'Ha Noi',
      role: Role.READER,
      status: UserStatus.ACTIVE,
    });

    expect(result.errors.fullName).toBe('Full name is required');
    expect(result.firstError).toBe('Full name is required');
  });

  it('TC_ND_VALIDATE_005 - validateCreateUser bao loi khi fullName ngan hon 2 ky tu', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateCreateUser({
      fullName: 'A',
      email: 'valid@example.com',
      password: 'FinalTest@123',
      confirmPassword: 'FinalTest@123',
      phoneNumber: '0901234567',
      address: 'Ha Noi',
      role: Role.READER,
      status: UserStatus.ACTIVE,
    });

    expect(result.errors.fullName).toBe('Full name must be at least 2 characters');
    expect(result.firstError).toBe('Full name must be at least 2 characters');
  });

  it('TC_ND_VALIDATE_006 - validateCreateUser bao loi khi password ngan hon 6 ky tu', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateCreateUser({
      fullName: 'Nguyen Van A',
      email: 'valid@example.com',
      password: '12345',
      confirmPassword: '12345',
      phoneNumber: '0901234567',
      address: 'Ha Noi',
      role: Role.READER,
      status: UserStatus.ACTIVE,
    });

    expect(result.errors.password).toBe('Password must be at least 6 characters');
    expect(result.firstError).toBe('Password must be at least 6 characters');
  });

  it('TC_ND_VALIDATE_007 - validateCreateUser bao loi khi confirmPassword khong khop', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateCreateUser({
      fullName: 'Nguyen Van A',
      email: 'valid@example.com',
      password: 'FinalTest@123',
      confirmPassword: 'KhacMatKhau@123',
      phoneNumber: '0901234567',
      address: 'Ha Noi',
      role: Role.READER,
      status: UserStatus.ACTIVE,
    });

    expect(result.errors.confirmPassword).toBe('Passwords do not match');
    expect(result.firstError).toBe('Passwords do not match');
  });

  it('TC_ND_VALIDATE_008 - validateCreateUser bao loi khi so dien thoai sai dinh dang', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateCreateUser({
      fullName: 'Nguyen Van A',
      email: 'valid@example.com',
      password: 'FinalTest@123',
      confirmPassword: 'FinalTest@123',
      phoneNumber: '09abc123',
      address: 'Ha Noi',
      role: Role.READER,
      status: UserStatus.ACTIVE,
    });

    expect(result.errors.phoneNumber).toBe('Invalid phone number format');
    expect(result.firstError).toBe('Invalid phone number format');
  });

  it('TC_ND_VALIDATE_009 - validateUpdateUser hop le khi chi cap nhat email', () => {
    // Ham test: validateUpdateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateUpdateUser({ email: 'update@example.com' });

    expect(result.errors).toEqual({});
    expect(result.firstError).toBeNull();
  });

  it('TC_ND_VALIDATE_010 - validateUpdateUser bao loi khi email rong', () => {
    // Ham test: validateUpdateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateUpdateUser({ email: '   ' });

    expect(result.errors.email).toBe('Email is required');
    expect(result.firstError).toBe('Email is required');
  });
});
