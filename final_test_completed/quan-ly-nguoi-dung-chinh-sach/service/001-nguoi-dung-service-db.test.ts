import { UserService } from '@/services/user.service';
import { prisma } from '@/lib/prisma';
import { Role, UserStatus } from '@prisma/client';
import { createDbUser, uniqueEmail } from '../../_helpers/db-test-utils';

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Quan ly nguoi dung - service - DB thuc va rollback truc tiep', () => {
  it('TC_ND_SERVICE_001 - UserService.createUser that bai khi email trung voi user khac trong DB', async () => {
    // Ham test: UserService.createUser()
    // Duong dan ham: src/services/user.service.ts
    const existedEmail = uniqueEmail('duplicate-source');
    const existed = await createDbUser(Role.READER, {
      fullName: 'FINAL_TEST_COMPLETED Duplicate Source',
      email: existedEmail,
    });

    try {
      // Buoc 1: SELECT user test vua tao de dam bao email da ton tai trong DB that.
      const before = await prisma.user.findUnique({ where: { email: existedEmail } });
      expect(before!.id).toBe(existed.id);

      // Buoc 2: Goi ham them user moi nhung dung lai email cua user khac.
      await expect(
        UserService.createUser({
          fullName: 'FINAL_TEST_COMPLETED Duplicate Attempt',
          email: existedEmail,
          password: 'FinalTest@123',
          role: Role.READER,
        })
      ).rejects.toThrow('Email already exists');

      // Buoc 3: SELECT lai DB de xac nhan khong tao them ban ghi trung email.
      const duplicated = await prisma.user.findMany({ where: { email: existedEmail } });
      expect(duplicated).toHaveLength(1);
    } finally {
      // Buoc 4: Rollback truc tiep bang deleteMany user test theo email.
      await prisma.user.deleteMany({ where: { email: existedEmail } });
    }
  });

  it('TC_ND_SERVICE_002 - UserService.createUser thanh cong voi email moi va rollback xoa user vua tao', async () => {
    // Ham test: UserService.createUser()
    // Duong dan ham: src/services/user.service.ts
    const email = uniqueEmail('create-success');

    try {
      // Buoc 1: SELECT DB that de dam bao email moi chua ton tai.
      await expect(prisma.user.findUnique({ where: { email } })).resolves.toBeNull();

      // Buoc 2: Goi ham them user vao DB that.
      const created = await UserService.createUser({
        fullName: 'FINAL_TEST_COMPLETED Create User',
        email,
        password: 'FinalTest@123',
        role: Role.READER,
      });

      // Buoc 3: SELECT lai DB de xac nhan user da duoc tao dung du lieu.
      const inDb = await prisma.user.findUnique({ where: { email } });
      expect(created.email).toBe(email);
      expect(inDb).not.toBeNull();
      expect(inDb!.isDeleted).toBe(false);
    } finally {
      // Buoc 4: Rollback truc tiep bang deleteMany user test theo email.
      await prisma.user.deleteMany({ where: { email } });
    }
  });

  it('TC_ND_SERVICE_003 - UserService.updateUser that bai khi sua email sang email cua user khac', async () => {
    // Ham test: UserService.updateUser()
    // Duong dan ham: src/services/user.service.ts
    const targetEmail = uniqueEmail('update-target');
    const otherEmail = uniqueEmail('update-other');
    const target = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Target', email: targetEmail });
    const other = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Other', email: otherEmail });

    try {
      // Buoc 1: SELECT 2 user vua tao trong DB that.
      const users = await prisma.user.findMany({ where: { email: { in: [targetEmail, otherEmail] } } });
      expect(users).toHaveLength(2);

      // Buoc 2: Goi ham sua email cua target thanh email dang thuoc ve other.
      await expect(UserService.updateUser(target.id, { email: other.email })).rejects.toThrow('Email already exists');

      // Buoc 3: SELECT lai DB de xac nhan target van giu email cu.
      const targetAfter = await prisma.user.findUnique({ where: { id: target.id } });
      expect(targetAfter!.email).toBe(targetEmail);
    } finally {
      // Buoc 4: Rollback truc tiep bang deleteMany 2 user test theo id.
      await prisma.user.deleteMany({ where: { id: { in: [target.id, other.id] } } });
    }
  });

  it('TC_ND_SERVICE_004 - UserService.updateUser doi status INACTIVE thi inactiveAt duoc gan', async () => {
    // Ham test: UserService.updateUser()
    // Duong dan ham: src/services/user.service.ts
    const email = uniqueEmail('inactive');
    const user = await createDbUser(Role.READER, { email });

    try {
      // Buoc 1: SELECT user test trong DB that truoc khi sua.
      const before = await prisma.user.findUnique({ where: { id: user.id } });
      expect(before!.status).toBe(UserStatus.ACTIVE);

      // Buoc 2: Goi ham sua status sang INACTIVE.
      const updated = await UserService.updateUser(user.id, { status: UserStatus.INACTIVE });

      // Buoc 3: SELECT lai DB de check status va inactiveAt.
      const inDb = await prisma.user.findUnique({ where: { id: user.id } });
      expect(updated.status).toBe(UserStatus.INACTIVE);
      expect(inDb!.inactiveAt).toBeInstanceOf(Date);
    } finally {
      // Buoc 4: Rollback truc tiep bang deleteMany user test theo id.
      await prisma.user.deleteMany({ where: { id: user.id } });
    }
  });

  it('TC_ND_SERVICE_005 - UserService.getUsers loc search role status va sap xep theo fullName tren DB that', async () => {
    // Ham test: UserService.getUsers()
    // Duong dan ham: src/services/user.service.ts
    const email = uniqueEmail('get-users');
    const user = await createDbUser(Role.READER, {
      fullName: 'FINAL_TEST_COMPLETED Alpha Search',
      email,
    });

    try {
      // Buoc 1: SELECT user test vua tao trong DB that.
      const inDb = await prisma.user.findUnique({ where: { id: user.id } });
      expect(inDb).not.toBeNull();

      // Buoc 2: Goi service voi search, role, status va sort hop le.
      const result = await UserService.getUsers({
        page: 1,
        limit: 10,
        search: 'Alpha Search',
        role: Role.READER,
        status: UserStatus.ACTIVE,
        sortBy: 'fullName',
        sortOrder: 'asc',
      });

      // Buoc 3: Check response co user va pagination tu DB that.
      expect(result.users.some(item => item.id === user.id)).toBe(true);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.total).toBeGreaterThanOrEqual(1);
    } finally {
      // Buoc 4: Rollback truc tiep bang deleteMany user test theo id.
      await prisma.user.deleteMany({ where: { id: user.id } });
    }
  });

  it('TC_ND_SERVICE_006 - UserService.getUserById tra ve null khi user khong ton tai', async () => {
    // Ham test: UserService.getUserById()
    // Duong dan ham: src/services/user.service.ts
    // Buoc 1: Chon id rat lon de tranh trung voi user that.
    const missingId = 999999999;

    // Buoc 2: Goi ham lay user theo id khong ton tai.
    const result = await UserService.getUserById(missingId);

    // Buoc 3: Kiem tra ket qua null.
    expect(result).toBeNull();
    // Buoc 4: Rollback: khong can xoa vi testcase khong tao du lieu.
  });

  it('TC_ND_SERVICE_007 - UserService.getUsersByIds tra ve danh sach user theo mang id', async () => {
    // Ham test: UserService.getUsersByIds()
    // Duong dan ham: src/services/user.service.ts
    const emailA = uniqueEmail('multi-a');
    const emailB = uniqueEmail('multi-b');
    const userA = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Multi A', email: emailA });
    const userB = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Multi B', email: emailB });

    try {
      // Buoc 1: SELECT 2 user test vua tao trong DB that.
      const before = await prisma.user.findMany({ where: { id: { in: [userA.id, userB.id] } } });
      expect(before).toHaveLength(2);

      // Buoc 2: Goi service lay nhieu user theo id.
      const result = await UserService.getUsersByIds([userA.id, userB.id]);

      // Buoc 3: Check service tra ve dung 2 user.
      expect(result.map(item => item.id).sort((a, b) => a - b)).toEqual([userA.id, userB.id].sort((a, b) => a - b));
    } finally {
      // Buoc 4: Rollback truc tiep bang deleteMany 2 user test theo id.
      await prisma.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });
    }
  });

  it('TC_ND_SERVICE_008 - UserService.updateUser bao loi khi user khong ton tai', async () => {
    // Ham test: UserService.updateUser()
    // Duong dan ham: src/services/user.service.ts
    // Buoc 1: Chon id khong ton tai trong DB.
    const missingId = 999999999;

    // Buoc 2: Goi ham sua user voi id khong ton tai.
    await expect(UserService.updateUser(missingId, { fullName: 'Khong ton tai' })).rejects.toThrow('User not found');

    // Buoc 3: Kiem tra ham nem loi dung nhu mong doi.
    // Buoc 4: Rollback: khong can xoa vi testcase khong tao du lieu.
  });

  it('TC_ND_SERVICE_009 - UserService.updateUser doi status ACTIVE thi inactiveAt duoc xoa', async () => {
    // Ham test: UserService.updateUser()
    // Duong dan ham: src/services/user.service.ts
    const email = uniqueEmail('active-again');
    const user = await createDbUser(Role.READER, { email });

    try {
      // Buoc 1: Setup user test dang INACTIVE va co inactiveAt trong DB that.
      await prisma.user.update({ where: { id: user.id }, data: { status: UserStatus.INACTIVE, inactiveAt: new Date() } });

      // Buoc 2: Goi service doi status tu INACTIVE ve ACTIVE.
      const updated = await UserService.updateUser(user.id, { status: UserStatus.ACTIVE });

      // Buoc 3: SELECT lai DB de check inactiveAt da xoa.
      const inDb = await prisma.user.findUnique({ where: { id: user.id } });
      expect(updated.status).toBe(UserStatus.ACTIVE);
      expect(inDb!.inactiveAt).toBeNull();
    } finally {
      // Buoc 4: Rollback truc tiep bang deleteMany user test theo id.
      await prisma.user.deleteMany({ where: { id: user.id } });
    }
  });

  it('TC_ND_SERVICE_010 - UserService.deleteBulkUsers xoa mem user ton tai va tra ve id khong ton tai', async () => {
    // Ham test: UserService.deleteBulkUsers()
    // Duong dan ham: src/services/user.service.ts
    const email = uniqueEmail('bulk-delete');
    const user = await createDbUser(Role.READER, { email });
    const missingId = 999999998;

    try {
      // Buoc 1: SELECT user test truoc khi xoa mem.
      const before = await prisma.user.findUnique({ where: { id: user.id } });
      expect(before!.isDeleted).toBe(false);

      // Buoc 2: Goi service xoa mem 1 user ton tai va 1 id khong ton tai.
      const result = await UserService.deleteBulkUsers([user.id, missingId]);

      // Buoc 3: SELECT lai DB de check user bi xoa mem va id khong ton tai duoc tra ve.
      const inDb = await prisma.user.findUnique({ where: { id: user.id } });
      expect(result.deletedCount).toBe(1);
      expect(result.notFoundIds).toEqual([missingId]);
      expect(inDb!.isDeleted).toBe(true);
      expect(inDb!.status).toBe(UserStatus.INACTIVE);
    } finally {
      // Buoc 4: Rollback truc tiep bang deleteMany user test theo id, xoa han ban ghi da soft delete.
      await prisma.user.deleteMany({ where: { id: user.id } });
    }
  });

  it('TC_ND_SERVICE_011 - UserService.emailExists tra ve dung khi co excludeId', async () => {
    // Ham test: UserService.emailExists()
    // Duong dan ham: src/services/user.service.ts
    const email = uniqueEmail('email-exists');
    const user = await createDbUser(Role.READER, { email });

    try {
      // Buoc 1: SELECT user test de dam bao email ton tai trong DB that.
      const before = await prisma.user.findUnique({ where: { email } });
      expect(before!.id).toBe(user.id);

      // Buoc 2: Goi service check email dang ton tai.
      const exists = await UserService.emailExists(email);

      // Buoc 3: Goi service check email nhung exclude chinh user do va so sanh ket qua.
      const excluded = await UserService.emailExists(email, user.id);
      expect(exists).toBe(true);
      expect(excluded).toBe(false);
    } finally {
      // Buoc 4: Rollback truc tiep bang deleteMany user test theo id.
      await prisma.user.deleteMany({ where: { id: user.id } });
    }
  });

  it('TC_ND_SERVICE_012 - UserService.updateUser nhan email va fullName dang Prisma set object', async () => {
    // Ham test: UserService.updateUser()
    // Duong dan ham: src/services/user.service.ts
    const beforeEmail = uniqueEmail('before-set');
    const afterEmail = uniqueEmail('after-set');
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Before Set', email: beforeEmail });

    try {
      // Buoc 1: SELECT user test truoc khi update.
      const before = await prisma.user.findUnique({ where: { id: user.id } });
      expect(before!.email).toBe(beforeEmail);

      // Buoc 2: Goi service voi email/fullName dang { set } de cover Prisma update input.
      const updated = await UserService.updateUser(user.id, {
        email: { set: afterEmail },
        fullName: { set: 'FINAL_TEST_COMPLETED After Set' },
      });

      // Buoc 3: SELECT lai DB de check da update dung.
      const inDb = await prisma.user.findUnique({ where: { id: user.id } });
      expect(updated.email).toBe(afterEmail);
      expect(inDb!.fullName).toBe('FINAL_TEST_COMPLETED After Set');
    } finally {
      // Buoc 4: Rollback truc tiep bang deleteMany user test theo id.
      await prisma.user.deleteMany({ where: { id: user.id } });
    }
  });

  it('TC_ND_SERVICE_013 - UserService.createUser gan role READER mac dinh khi khong truyen role', async () => {
    // Ham test: UserService.createUser()
    // Duong dan ham: src/services/user.service.ts
    const email = uniqueEmail('default-role');

    try {
      // Buoc 1: SELECT DB that de dam bao email moi chua ton tai.
      await expect(prisma.user.findUnique({ where: { email } })).resolves.toBeNull();

      // Buoc 2: Goi ham them user nhung khong truyen role.
      const created = await UserService.createUser({
        fullName: 'FINAL_TEST_COMPLETED Default Role',
        email,
        password: 'FinalTest@123',
      });

      // Buoc 3: SELECT lai DB de check role mac dinh la READER.
      const inDb = await prisma.user.findUnique({ where: { email } });
      expect(created.role).toBe(Role.READER);
      expect(inDb!.role).toBe(Role.READER);
    } finally {
      // Buoc 4: Rollback truc tiep bang deleteMany user test theo email.
      await prisma.user.deleteMany({ where: { email } });
    }
  });
});
