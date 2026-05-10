import { UserService } from '@/services/user.service';
import { prisma } from '@/lib/prisma';
import { Role, UserStatus } from '@prisma/client';
import { cleanupFinalTestData, createDbUser, uniqueEmail } from '../../_helpers/db-test-utils';

afterEach(async () => {
  await cleanupFinalTestData();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Quan ly nguoi dung - service - DB thuc va rollback', () => {
  it('TC_ND_SERVICE_001 - them nguoi dung that bai khi email trung voi user dang co trong DB', async () => {
    // Ham test: UserService.createUser()
    // Duong dan ham: src/services/user.service.ts
    // Buoc 1: SELECT 1 user that trong DB de lay email dang ton tai.
    const existing = await prisma.user.findFirst({ where: { isDeleted: false }, select: { email: true } });
    expect(existing).not.toBeNull();

    // Buoc 2: Goi ham them user voi email trung.
    await expect(
      UserService.createUser({
        fullName: 'FINAL_TEST_COMPLETED Duplicate Email',
        email: existing!.email,
        password: 'FinalTest@123',
        role: Role.READER,
      })
    ).rejects.toThrow('Email already exists');

    // Buoc 3: Check DB khong phat sinh them user nao co email trung.
    const duplicated = await prisma.user.findMany({ where: { email: existing!.email } });
    expect(duplicated).toHaveLength(1);
    // Buoc 4: Rollback: khong can xoa vi create fail, afterEach van cleanup du lieu test neu co.
  });

  it('TC_ND_SERVICE_002 - them nguoi dung thanh cong voi email moi roi rollback xoa khoi DB', async () => {
    // Ham test: UserService.createUser()
    // Duong dan ham: src/services/user.service.ts
    const email = uniqueEmail('create-success');

    try {
      // Buoc 1: Dam bao email moi chua ton tai.
      await expect(prisma.user.findUnique({ where: { email } })).resolves.toBeNull();

      // Buoc 2: Goi ham them user vao DB that.
      const created = await UserService.createUser({
        fullName: 'FINAL_TEST_COMPLETED Create User',
        email,
        password: 'FinalTest@123',
        role: Role.READER,
      });

      // Buoc 3: SELECT lai DB de xac nhan da them.
      const inDb = await prisma.user.findUnique({ where: { email } });
      expect(created.email).toBe(email);
      expect(inDb).not.toBeNull();
      expect(inDb!.isDeleted).toBe(false);
    } finally {
      // Buoc 4: Rollback xoa user test khoi DB.
      await prisma.user.deleteMany({ where: { email } });
    }
  });

  it('TC_ND_SERVICE_003 - sua email that bai khi email moi trung user khac va rollback du lieu chuan bi', async () => {
    // Ham test: UserService.updateUser()
    // Duong dan ham: src/services/user.service.ts
    const target = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Target' });
    const other = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Other' });

    // Buoc 1: SELECT 2 user vua tao trong DB.
    const users = await prisma.user.findMany({ where: { id: { in: [target.id, other.id] } } });
    expect(users).toHaveLength(2);

    // Buoc 2: Goi ham update target sang email cua other.
    await expect(UserService.updateUser(target.id, { email: other.email })).rejects.toThrow('Email already exists');

    // Buoc 3: Check target van giu email cu.
    const targetAfter = await prisma.user.findUnique({ where: { id: target.id } });
    expect(targetAfter!.email).toBe(target.email);
    // Buoc 4: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_ND_SERVICE_004 - doi status INACTIVE thi inactiveAt duoc gan va rollback xoa user test', async () => {
    // Ham test: UserService.updateUser()
    // Duong dan ham: src/services/user.service.ts
    const user = await createDbUser(Role.READER, { email: uniqueEmail('inactive') });

    // Buoc 1: Goi ham update status tren DB that.
    const updated = await UserService.updateUser(user.id, { status: UserStatus.INACTIVE });

    // Buoc 2: SELECT lai DB de check status va inactiveAt.
    const inDb = await prisma.user.findUnique({ where: { id: user.id } });
    expect(updated.status).toBe(UserStatus.INACTIVE);
    expect(inDb!.inactiveAt).toBeInstanceOf(Date);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });
});
