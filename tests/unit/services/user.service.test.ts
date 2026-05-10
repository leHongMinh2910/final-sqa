import { prisma } from '@/lib/prisma';
import { PasswordUtils } from '@/lib/utils';
import { GorseService } from '@/services/gorse.service';
import { UserService } from '@/services/user.service';
import { Role, UserStatus } from '@prisma/client';
import { expectNoDbMutation, resetUnitMocks } from '../helpers/mock-prisma';

jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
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
    createUserPayload: jest.fn(),
    insertUser: jest.fn(),
    toGorseUserId: jest.fn((id: number) => String(id)),
    updateUser: jest.fn(),
    deleteUser: jest.fn(),
  },
}));

const userModel = prisma.user as unknown as Record<string, jest.Mock>;
const baseUser = {
  id: 1,
  fullName: 'Nguyen Van A',
  email: 'a@example.com',
  phoneNumber: '0900000000',
  address: 'Ha Noi',
  avatarUrl: null,
  role: Role.READER,
  status: UserStatus.ACTIVE,
  violationPoints: 0,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  inactiveAt: null,
};

describe('unit/services - UserService', () => {
  beforeEach(() => {
    resetUnitMocks(userModel);
    (PasswordUtils.hash as jest.Mock).mockReset();
    Object.values(GorseService).forEach(fn => {
      if (jest.isMockFunction(fn)) fn.mockReset();
    });
    (GorseService.toGorseUserId as jest.Mock).mockImplementation((id: number) => String(id));
  });

  it('TC_SVC_USER_001 - createUser hashes password, writes user and syncs reader to Gorse', async () => {
    userModel.findUnique.mockResolvedValue(null);
    (PasswordUtils.hash as jest.Mock).mockResolvedValue('hashed-password');
    userModel.create.mockResolvedValue(baseUser);
    (GorseService.createUserPayload as jest.Mock).mockReturnValue({ UserId: '1' });
    (GorseService.insertUser as jest.Mock).mockResolvedValue(undefined);

    const result = await UserService.createUser({
      fullName: baseUser.fullName,
      email: baseUser.email,
      password: 'secret123',
      phoneNumber: baseUser.phoneNumber,
      address: baseUser.address,
      role: Role.READER,
    });

    expect(result).toEqual(baseUser);
    expect(userModel.findUnique).toHaveBeenCalledWith({ where: { email: baseUser.email } });
    expect(PasswordUtils.hash).toHaveBeenCalledWith('secret123');
    expect(userModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          password: 'hashed-password',
          status: UserStatus.ACTIVE,
        }),
      })
    );
    expect(GorseService.insertUser).toHaveBeenCalledWith({ UserId: '1' });
  });

  it('TC_SVC_USER_002 - createUser rejects duplicate email and rolls back write calls', async () => {
    userModel.findUnique.mockResolvedValue(baseUser);

    await expect(
      UserService.createUser({
        fullName: baseUser.fullName,
        email: baseUser.email,
        password: 'secret123',
        role: Role.READER,
      })
    ).rejects.toThrow('Email already exists');

    expectNoDbMutation(userModel.create, userModel.update, userModel.updateMany);
    expect(PasswordUtils.hash).not.toHaveBeenCalled();
    expect(GorseService.insertUser).not.toHaveBeenCalled();
  });

  it('TC_SVC_USER_003 - getUsers applies search, role, status, sorting and pagination', async () => {
    userModel.findMany.mockResolvedValue([baseUser]);
    userModel.count.mockResolvedValue(1);

    const result = await UserService.getUsers({
      page: 2,
      limit: 5,
      search: 'nguyen',
      role: Role.READER,
      status: UserStatus.ACTIVE,
      sortBy: 'email',
      sortOrder: 'asc',
    });

    expect(result.pagination).toEqual({ page: 2, limit: 5, total: 1, totalPages: 1 });
    expect(userModel.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isDeleted: false,
          role: Role.READER,
          status: UserStatus.ACTIVE,
          OR: expect.any(Array),
        }),
        skip: 5,
        take: 5,
        orderBy: { email: 'asc' },
      })
    );
  });

  it('TC_SVC_USER_004 - updateUser sets inactiveAt when status changes to INACTIVE', async () => {
    userModel.findFirst.mockResolvedValue(baseUser);
    userModel.update.mockResolvedValue({
      ...baseUser,
      status: UserStatus.INACTIVE,
      inactiveAt: new Date('2026-01-02'),
    });

    await UserService.updateUser(1, { status: UserStatus.INACTIVE });

    expect(userModel.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1 },
        data: expect.objectContaining({
          status: UserStatus.INACTIVE,
          inactiveAt: expect.any(Date),
        }),
      })
    );
  });

  it('TC_SVC_USER_005 - updateUser rejects missing user and rolls back update', async () => {
    userModel.findFirst.mockResolvedValue(null);

    await expect(UserService.updateUser(999, { fullName: 'Missing' })).rejects.toThrow(
      'User not found'
    );

    expectNoDbMutation(userModel.create, userModel.update, userModel.updateMany);
  });

  it('TC_SVC_USER_006 - updateUser rejects duplicate new email before update', async () => {
    userModel.findFirst.mockResolvedValue(baseUser);
    userModel.findUnique.mockResolvedValue({ ...baseUser, id: 2, email: 'new@example.com' });

    await expect(UserService.updateUser(1, { email: 'new@example.com' })).rejects.toThrow(
      'Email already exists'
    );

    expectNoDbMutation(userModel.create, userModel.update, userModel.updateMany);
  });

  it('TC_SVC_USER_007 - deleteBulkUsers soft deletes existing IDs and reports missing IDs', async () => {
    userModel.findMany
      .mockResolvedValueOnce([{ id: 1 }, { id: 2 }])
      .mockResolvedValueOnce([{ id: 1 }, { id: 2 }]);
    userModel.updateMany.mockResolvedValue({ count: 2 });
    (GorseService.deleteUser as jest.Mock).mockResolvedValue(undefined);

    const result = await UserService.deleteBulkUsers([1, 2, 3]);

    expect(result).toEqual({ deletedCount: 2, notFoundIds: [3] });
    expect(userModel.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [1, 2] } },
      data: {
        isDeleted: true,
        status: UserStatus.INACTIVE,
        inactiveAt: expect.any(Date),
      },
    });
  });

  it('TC_SVC_USER_008 - deleteBulkUsers rolls back mutation when no ID exists', async () => {
    userModel.findMany.mockResolvedValue([]);

    const result = await UserService.deleteBulkUsers([404]);

    expect(result).toEqual({ deletedCount: 0, notFoundIds: [404] });
    expectNoDbMutation(userModel.create, userModel.update, userModel.updateMany);
    expect(GorseService.deleteUser).not.toHaveBeenCalled();
  });
});
