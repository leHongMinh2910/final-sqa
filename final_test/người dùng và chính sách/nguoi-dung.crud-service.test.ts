import { prisma } from '@/lib/prisma';
import { PasswordUtils } from '@/lib/utils';
import { GorseService } from '@/services/gorse.service';
import { UserService } from '@/services/user.service';
import { Role, UserStatus } from '@prisma/client';

jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  },
}));

jest.mock('@/lib/utils', () => ({
  PasswordUtils: {
    hash: jest.fn(),
  },
}));

jest.mock('@/services/gorse.service', () => ({
  GorseService: {
    insertUser: jest.fn(),
    createUserPayload: jest.fn(),
    updateUser: jest.fn(),
    deleteUser: jest.fn(),
    toGorseUserId: jest.fn((id: number) => String(id)),
  },
}));

const userSelect = {
  id: true,
  fullName: true,
  email: true,
  phoneNumber: true,
  address: true,
  avatarUrl: true,
  role: true,
  status: true,
  violationPoints: true,
  createdAt: true,
  updatedAt: true,
  inactiveAt: true,
};

const publicUser = {
  id: 1,
  fullName: 'Nguyen Van A',
  email: 'a@example.com',
  phoneNumber: '0901234567',
  address: 'Ha Noi',
  avatarUrl: null,
  role: Role.READER,
  status: UserStatus.ACTIVE,
  violationPoints: 0,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  inactiveAt: null,
  firstLoginAt: null,
  interest: null,
};

beforeEach(() => {
  jest.resetAllMocks();
});

describe('Nguoi dung CRUD - UserService.createUser', () => {
  it('TC_ND_CRUD_001 - them nguoi dung thanh cong khi email chua ton tai', async () => {
    // Ham test: UserService.createUser()
    // Duong dan ham: src/services/user.service.ts
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
    (PasswordUtils.hash as jest.Mock).mockResolvedValue('hashed_password');
    (prisma.user.create as jest.Mock).mockResolvedValue(publicUser);
    (GorseService.createUserPayload as jest.Mock).mockReturnValue({ UserId: '1' });

    const result = await UserService.createUser({
      fullName: 'Nguyen Van A',
      email: 'a@example.com',
      password: 'Password123',
      phoneNumber: '0901234567',
      address: 'Ha Noi',
      role: Role.READER,
    });

    expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: 'a@example.com' } });
    expect(PasswordUtils.hash).toHaveBeenCalledWith('Password123');
    expect(prisma.user.create).toHaveBeenCalledWith({
      data: {
        fullName: 'Nguyen Van A',
        email: 'a@example.com',
        password: 'hashed_password',
        phoneNumber: '0901234567',
        address: 'Ha Noi',
        role: Role.READER,
        status: UserStatus.ACTIVE,
      },
      select: userSelect,
    });
    expect(result).toEqual(publicUser);
  });

  it('TC_ND_CRUD_002 - them nguoi dung that bai khi email bi trung unique', async () => {
    // Ham test: UserService.createUser()
    // Duong dan ham: src/services/user.service.ts
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(publicUser);

    await expect(
      UserService.createUser({
        fullName: 'Nguyen Van B',
        email: 'a@example.com',
        password: 'Password123',
      })
    ).rejects.toThrow('Email already exists');

    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('TC_ND_CRUD_003 - van cho them khi trung so dien thoai vi phoneNumber khong unique trong schema', async () => {
    // Ham test: UserService.createUser()
    // Duong dan ham: src/services/user.service.ts
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
    (PasswordUtils.hash as jest.Mock).mockResolvedValue('hashed_password');
    (prisma.user.create as jest.Mock).mockResolvedValue({
      ...publicUser,
      id: 2,
      email: 'b@example.com',
      phoneNumber: '0901234567',
    });

    const result = await UserService.createUser({
      fullName: 'Nguyen Van B',
      email: 'b@example.com',
      password: 'Password123',
      phoneNumber: '0901234567',
    });

    expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: 'b@example.com' } });
    expect(prisma.user.create).toHaveBeenCalled();
    expect(result.phoneNumber).toBe('0901234567');
  });
});

describe('Nguoi dung CRUD - UserService.getUsers/getUserById', () => {
  it('TC_ND_CRUD_004 - lay danh sach nguoi dung co search, filter role/status va phan trang', async () => {
    // Ham test: UserService.getUsers()
    // Duong dan ham: src/services/user.service.ts
    (prisma.user.findMany as jest.Mock).mockResolvedValue([publicUser]);
    (prisma.user.count as jest.Mock).mockResolvedValue(1);

    const result = await UserService.getUsers({
      search: 'nguyen',
      role: Role.READER,
      status: UserStatus.ACTIVE,
      page: 2,
      limit: 5,
      sortBy: 'email',
      sortOrder: 'asc',
    });

    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: {
        isDeleted: false,
        OR: [
          { fullName: { contains: 'nguyen' } },
          { email: { contains: 'nguyen' } },
          { phoneNumber: { contains: 'nguyen' } },
        ],
        role: Role.READER,
        status: UserStatus.ACTIVE,
      },
      skip: 5,
      take: 5,
      orderBy: { email: 'asc' },
      select: userSelect,
    });
    expect(result.pagination).toEqual({ page: 2, limit: 5, total: 1, totalPages: 1 });
  });

  it('TC_ND_CRUD_005 - lay chi tiet nguoi dung theo id va bo qua user da xoa mem', async () => {
    // Ham test: UserService.getUserById()
    // Duong dan ham: src/services/user.service.ts
    (prisma.user.findFirst as jest.Mock).mockResolvedValue(publicUser);

    const result = await UserService.getUserById(1);

    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: { id: 1, isDeleted: false },
      select: {
        ...userSelect,
        firstLoginAt: true,
        interest: true,
      },
    });
    expect(result).toEqual(publicUser);
  });
});

describe('Nguoi dung CRUD - UserService.updateUser', () => {
  it('TC_ND_CRUD_006 - sua nguoi dung thanh cong khi email moi chua ton tai', async () => {
    // Ham test: UserService.updateUser()
    // Duong dan ham: src/services/user.service.ts
    const updatedUser = { ...publicUser, email: 'new@example.com', fullName: 'Nguyen Van A Moi' };
    (prisma.user.findFirst as jest.Mock).mockResolvedValue(publicUser);
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.user.update as jest.Mock).mockResolvedValue(updatedUser);
    (GorseService.toGorseUserId as jest.Mock).mockReturnValue('1');

    const result = await UserService.updateUser(1, {
      email: { set: 'new@example.com' },
      fullName: { set: 'Nguyen Van A Moi' },
    });

    expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: 'new@example.com' } });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: {
        email: { set: 'new@example.com' },
        fullName: { set: 'Nguyen Van A Moi' },
      },
      select: {
        ...userSelect,
        firstLoginAt: true,
        interest: true,
      },
    });
    expect(result).toEqual(updatedUser);
  });

  it('TC_ND_CRUD_007 - sua email that bai khi email moi bi trung unique voi user khac', async () => {
    // Ham test: UserService.updateUser()
    // Duong dan ham: src/services/user.service.ts
    (prisma.user.findFirst as jest.Mock).mockResolvedValue(publicUser);
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({ ...publicUser, id: 2 });

    await expect(
      UserService.updateUser(1, {
        email: { set: 'b@example.com' },
      })
    ).rejects.toThrow('Email already exists');

    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('TC_ND_CRUD_008 - sua so dien thoai trung van thanh cong vi phoneNumber khong unique trong schema', async () => {
    // Ham test: UserService.updateUser()
    // Duong dan ham: src/services/user.service.ts
    const updatedUser = { ...publicUser, phoneNumber: '0988888888' };
    (prisma.user.findFirst as jest.Mock).mockResolvedValue(publicUser);
    (prisma.user.update as jest.Mock).mockResolvedValue(updatedUser);

    const result = await UserService.updateUser(1, {
      phoneNumber: { set: '0988888888' },
    });

    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1 },
        data: { phoneNumber: { set: '0988888888' } },
      })
    );
    expect(result.phoneNumber).toBe('0988888888');
  });

  it('TC_ND_CRUD_009 - sua status thanh INACTIVE thi gan inactiveAt', async () => {
    // Ham test: UserService.updateUser()
    // Duong dan ham: src/services/user.service.ts
    (prisma.user.findFirst as jest.Mock).mockResolvedValue(publicUser);
    (prisma.user.update as jest.Mock).mockResolvedValue({
      ...publicUser,
      status: UserStatus.INACTIVE,
      inactiveAt: new Date('2026-01-02T00:00:00Z'),
    });

    await UserService.updateUser(1, {
      status: { set: UserStatus.INACTIVE },
    });

    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: { set: UserStatus.INACTIVE },
          inactiveAt: expect.any(Date),
        }),
      })
    );
  });

  it('TC_ND_CRUD_010 - sua nguoi dung that bai khi id khong ton tai', async () => {
    // Ham test: UserService.updateUser()
    // Duong dan ham: src/services/user.service.ts
    (prisma.user.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(
      UserService.updateUser(999, { fullName: { set: 'Khong Ton Tai' } })
    ).rejects.toThrow('User not found');

    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});

describe('Nguoi dung CRUD - UserService.deleteBulkUsers/emailExists', () => {
  it('TC_ND_CRUD_011 - xoa mem nhieu nguoi dung va tra ve id khong tim thay', async () => {
    // Ham test: UserService.deleteBulkUsers()
    // Duong dan ham: src/services/user.service.ts
    (prisma.user.findMany as jest.Mock)
      .mockResolvedValueOnce([{ id: 1 }, { id: 2 }])
      .mockResolvedValueOnce([{ id: 1 }, { id: 2 }]);
    (prisma.user.updateMany as jest.Mock).mockResolvedValue({ count: 2 });
    (GorseService.deleteUser as jest.Mock).mockResolvedValue(undefined);

    const result = await UserService.deleteBulkUsers([1, 2, 999]);

    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [1, 2] } },
      data: {
        isDeleted: true,
        status: UserStatus.INACTIVE,
        inactiveAt: expect.any(Date),
      },
    });
    expect(result).toEqual({ deletedCount: 2, notFoundIds: [999] });
  });

  it('TC_ND_CRUD_012 - kiem tra email ton tai co excludeId khi sua user', async () => {
    // Ham test: UserService.emailExists()
    // Duong dan ham: src/services/user.service.ts
    (prisma.user.findFirst as jest.Mock).mockResolvedValue(publicUser);

    const result = await UserService.emailExists('a@example.com', 1);

    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: {
        email: 'a@example.com',
        id: { not: 1 },
      },
    });
    expect(result).toBe(true);
  });
});
