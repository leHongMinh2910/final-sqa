import { GET, POST } from '@/app/api/users/route';
import { prisma } from '@/lib/prisma';
import { Role } from '@prisma/client';
import { authToken, cleanupFinalTestData, findOrCreateActor, jsonRequest, uniqueEmail } from '../../_helpers/db-test-utils';

afterEach(async () => {
  await cleanupFinalTestData();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Quan ly nguoi dung - route - DB thuc va rollback', () => {
  it('TC_ND_ROUTE_001 - POST /api/users them reader thanh cong va rollback xoa khoi DB', async () => {
    // Ham test: POST /api/users
    // Duong dan ham: src/app/api/users/route.ts
    const librarian = await findOrCreateActor(Role.LIBRARIAN);
    const email = uniqueEmail('route-create');

    try {
      // Buoc 1: Tao JWT that cho librarian/admin va dam bao email moi chua co.
      const token = authToken(librarian);
      await expect(prisma.user.findUnique({ where: { email } })).resolves.toBeNull();

      // Buoc 2: Goi route POST them user vao DB that.
      const response = await POST(
        jsonRequest('http://localhost:3000/api/users', {
          fullName: 'FINAL_TEST_COMPLETED Route User',
          email,
          password: 'FinalTest@123',
          role: Role.READER,
        }, token) as never
      );
      const json = await response.json();

      // Buoc 3: SELECT lai DB de xac nhan da them.
      const inDb = await prisma.user.findUnique({ where: { email } });
      expect(response.status).toBe(201);
      expect(json.success).toBe(true);
      expect(inDb).not.toBeNull();
    } finally {
      // Buoc 4: Rollback xoa user test.
      await prisma.user.deleteMany({ where: { email } });
    }
  });

  it('TC_ND_ROUTE_002 - POST /api/users that bai khi email trung lay tu DB va khong tao ban ghi moi', async () => {
    // Ham test: POST /api/users
    // Duong dan ham: src/app/api/users/route.ts
    const librarian = await findOrCreateActor(Role.LIBRARIAN);

    // Buoc 1: SELECT 1 user that trong DB de lay email trung.
    const existing = await prisma.user.findFirst({ where: { isDeleted: false }, select: { email: true } });
    expect(existing).not.toBeNull();

    // Buoc 2: Goi route POST voi email trung.
    const response = await POST(
      jsonRequest('http://localhost:3000/api/users', {
        fullName: 'FINAL_TEST_COMPLETED Duplicate Route User',
        email: existing!.email,
        password: 'FinalTest@123',
        role: Role.READER,
      }, authToken(librarian)) as never
    );
    const json = await response.json();

    // Buoc 3: Check response loi va DB van chi co 1 email do.
    const duplicated = await prisma.user.findMany({ where: { email: existing!.email } });
    expect(response.status).toBe(409);
    expect(json.success).toBe(false);
    expect(duplicated).toHaveLength(1);
    // Buoc 4: Rollback khong can xoa vi create fail.
  });

  it('TC_ND_ROUTE_003 - GET /api/users loc theo search va role bang DB that', async () => {
    // Ham test: GET /api/users
    // Duong dan ham: src/app/api/users/route.ts
    const librarian = await findOrCreateActor(Role.LIBRARIAN);
    const user = await prisma.user.create({
      data: {
        fullName: 'FINAL_TEST_COMPLETED Search Reader',
        email: uniqueEmail('search-reader'),
        password: 'hashed-for-route-list',
        role: Role.READER,
        status: 'ACTIVE',
      },
    });

    // Buoc 1: Goi route GET voi search theo email user vua tao.
    const response = await GET(
      jsonRequest(`http://localhost:3000/api/users?page=1&limit=10&search=${encodeURIComponent(user.email)}&role=READER`, undefined, authToken(librarian)) as never
    );
    const json = await response.json();

    // Buoc 2: Check response co user tu DB that.
    expect(response.status).toBe(200);
    expect(json.data.users.some((item: { id: number }) => item.id === user.id)).toBe(true);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_ND_ROUTE_004 - POST /api/users bao loi khi email sai dinh dang', async () => {
    // Ham test: POST /api/users
    // Duong dan ham: src/app/api/users/route.ts
    const librarian = await findOrCreateActor(Role.LIBRARIAN);

    // Buoc 1: Goi route POST voi email sai dinh dang.
    const response = await POST(
      jsonRequest('http://localhost:3000/api/users', {
        fullName: 'FINAL_TEST_COMPLETED Invalid Email Route User',
        email: 'email-sai',
        password: 'FinalTest@123',
        role: Role.READER,
      }, authToken(librarian)) as never
    );
    const json = await response.json();

    // Buoc 2: Check loi validate va DB khong tao user test.
    const created = await prisma.user.findFirst({ where: { fullName: 'FINAL_TEST_COMPLETED Invalid Email Route User' } });
    expect(response.status).toBe(400);
    expect(json.error).toBe('Invalid email format');
    expect(created).toBeNull();
  });

  it('TC_ND_ROUTE_005 - POST /api/users bao loi khi librarian tao ADMIN', async () => {
    // Ham test: POST /api/users
    // Duong dan ham: src/app/api/users/route.ts
    const librarian = await findOrCreateActor(Role.LIBRARIAN);

    // Buoc 1: Goi route POST bang librarian nhung tao role ADMIN.
    const response = await POST(
      jsonRequest('http://localhost:3000/api/users', {
        fullName: 'FINAL_TEST_COMPLETED Forbidden Admin Route User',
        email: uniqueEmail('forbidden-admin'),
        password: 'FinalTest@123',
        role: Role.ADMIN,
      }, authToken(librarian)) as never
    );
    const json = await response.json();

    // Buoc 2: Check loi phan quyen.
    expect(response.status).toBe(403);
    expect(json.success).toBe(false);
  });
});
