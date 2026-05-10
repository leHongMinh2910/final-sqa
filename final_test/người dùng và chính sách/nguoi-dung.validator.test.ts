import { Role, UserStatus } from '@prisma/client';
import {
  CreateUserFormState,
  validateCreateUser,
  validateUpdateUser,
} from '@/lib/validators/user';

const validCreateUserForm: CreateUserFormState = {
  fullName: 'Nguyen Van A',
  email: 'nguyenvana@example.com',
  password: 'Password123',
  confirmPassword: 'Password123',
  phoneNumber: '0901234567',
  address: 'Ha Noi',
  role: Role.READER,
  status: UserStatus.ACTIVE,
};

describe('Nguoi dung - validateCreateUser', () => {
  it('TC_ND_CREATE_001 - khong bao loi khi thong tin tao nguoi dung hop le', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateCreateUser(validCreateUserForm);

    expect(result.errors).toEqual({});
    expect(result.firstError).toBeNull();
  });

  it('TC_ND_CREATE_002 - bao loi khi ho ten rong', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateCreateUser({
      ...validCreateUserForm,
      fullName: '   ',
    });

    expect(result.errors.fullName).toBe('Full name is required');
    expect(result.firstError).toBe('Full name is required');
  });

  it('TC_ND_CREATE_003 - bao loi khi email sai dinh dang', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateCreateUser({
      ...validCreateUserForm,
      email: 'email-sai-dinh-dang',
    });

    expect(result.errors.email).toBe('Invalid email format');
    expect(result.firstError).toBe('Invalid email format');
  });

  it('TC_ND_CREATE_004 - bao loi khi mat khau ngan hon 6 ky tu', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateCreateUser({
      ...validCreateUserForm,
      password: '12345',
      confirmPassword: '12345',
    });

    expect(result.errors.password).toBe('Password must be at least 6 characters');
    expect(result.firstError).toBe('Password must be at least 6 characters');
  });

  it('TC_ND_CREATE_005 - bao loi khi xac nhan mat khau khong khop', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateCreateUser({
      ...validCreateUserForm,
      confirmPassword: 'Password999',
    });

    expect(result.errors.confirmPassword).toBe('Passwords do not match');
    expect(result.firstError).toBe('Passwords do not match');
  });

  it('TC_ND_CREATE_006 - bao loi khi so dien thoai co ky tu khong hop le', () => {
    // Ham test: validateCreateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateCreateUser({
      ...validCreateUserForm,
      phoneNumber: '09012abc67',
    });

    expect(result.errors.phoneNumber).toBe('Invalid phone number format');
    expect(result.firstError).toBe('Invalid phone number format');
  });
});

describe('Nguoi dung - validateUpdateUser', () => {
  it('TC_ND_UPDATE_001 - khong bao loi khi chi cap nhat ho ten hop le', () => {
    // Ham test: validateUpdateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateUpdateUser({
      fullName: 'Tran Thi B',
    });

    expect(result.errors).toEqual({});
    expect(result.firstError).toBeNull();
  });

  it('TC_ND_UPDATE_002 - bao loi khi email cap nhat sai dinh dang', () => {
    // Ham test: validateUpdateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateUpdateUser({
      email: 'sai-email',
    });

    expect(result.errors.email).toBe('Invalid email format');
    expect(result.firstError).toBe('Invalid email format');
  });

  it('TC_ND_UPDATE_003 - bao loi khi dia chi dai hon 500 ky tu', () => {
    // Ham test: validateUpdateUser()
    // Duong dan ham: src/lib/validators/user.ts
    const result = validateUpdateUser({
      address: 'A'.repeat(501),
    });

    expect(result.errors.address).toBe('Address must be less than 500 characters');
    expect(result.firstError).toBe('Address must be less than 500 characters');
  });
});
