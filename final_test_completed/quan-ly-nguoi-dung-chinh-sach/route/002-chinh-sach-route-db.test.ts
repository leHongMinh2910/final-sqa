import { DELETE, PUT } from '@/app/api/policies/[id]/route';
import { GET, POST } from '@/app/api/policies/route';
import { GET as GET_ONE } from '@/app/api/policies/[id]/route';
import { prisma } from '@/lib/prisma';
import { Role, Unit } from '@prisma/client';
import { authToken, cleanupFinalTestData, createDbPolicy, findOrCreateActor, jsonRequest, uniqueId } from '../../_helpers/db-test-utils';

afterEach(async () => {
  await cleanupFinalTestData();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Quan ly chinh sach - route - DB thuc va rollback', () => {
  it('TC_CS_ROUTE_001 - POST /api/policies them chinh sach moi roi rollback xoa khoi DB', async () => {
    // Ham test: POST /api/policies
    // Duong dan ham: src/app/api/policies/route.ts
    const librarian = await findOrCreateActor(Role.LIBRARIAN);
    const id = uniqueId('TC_POLICY');

    try {
      // Buoc 1: Check id policy moi chua ton tai.
      await expect(prisma.policy.findUnique({ where: { id } })).resolves.toBeNull();

      // Buoc 2: Goi route POST tao policy vao DB that.
      const response = await POST(
        jsonRequest('http://localhost:3000/api/policies', {
          id,
          name: 'FINAL_TEST_COMPLETED Policy Create',
          amount: 7000,
          unit: Unit.PER_DAY,
        }, authToken(librarian)) as never
      );
      const json = await response.json();

      // Buoc 3: SELECT lai DB de xac nhan da them.
      const inDb = await prisma.policy.findUnique({ where: { id } });
      expect(response.status).toBe(201);
      expect(json.success).toBe(true);
      expect(inDb).not.toBeNull();
    } finally {
      // Buoc 4: Rollback xoa policy test.
      await prisma.policy.deleteMany({ where: { id } });
    }
  });

  it('TC_CS_ROUTE_002 - POST /api/policies that bai khi id trung lay tu DB va khong tao moi', async () => {
    // Ham test: POST /api/policies
    // Duong dan ham: src/app/api/policies/route.ts
    const librarian = await findOrCreateActor(Role.LIBRARIAN);

    // Buoc 1: SELECT 1 policy that trong DB de lay id trung.
    const existing = await prisma.policy.findFirst({ select: { id: true } });
    expect(existing).not.toBeNull();

    // Buoc 2: Goi route POST voi id trung.
    const response = await POST(
      jsonRequest('http://localhost:3000/api/policies', {
        id: existing!.id,
        name: 'FINAL_TEST_COMPLETED Duplicate Policy',
        amount: 1000,
        unit: Unit.PER_DAY,
      }, authToken(librarian)) as never
    );
    const json = await response.json();

    // Buoc 3: Check loi va DB van chi co 1 policy id do.
    const duplicated = await prisma.policy.findMany({ where: { id: existing!.id } });
    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
    expect(duplicated).toHaveLength(1);
    // Buoc 4: Rollback khong can xoa vi create fail.
  });

  it('TC_CS_ROUTE_003 - PUT /api/policies/[id] cap nhat amount va rollback xoa policy test', async () => {
    // Ham test: PUT /api/policies/[id]
    // Duong dan ham: src/app/api/policies/[id]/route.ts
    const librarian = await findOrCreateActor(Role.LIBRARIAN);
    const policy = await createDbPolicy({ id: uniqueId('TC_POLICY'), amount: 1000 });

    // Buoc 1: Goi route PUT update policy trong DB that.
    const response = await PUT(
      jsonRequest(`http://localhost:3000/api/policies/${policy.id}`, { amount: 2000 }, authToken(librarian)) as never,
      { params: Promise.resolve({ id: policy.id }) }
    );
    const json = await response.json();

    // Buoc 2: SELECT lai DB de check amount da doi.
    const inDb = await prisma.policy.findUnique({ where: { id: policy.id } });
    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
    expect(inDb!.amount).toBe(2000);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_CS_ROUTE_004 - DELETE /api/policies/[id] xoa mem va rollback hard delete policy test', async () => {
    // Ham test: DELETE /api/policies/[id]
    // Duong dan ham: src/app/api/policies/[id]/route.ts
    const librarian = await findOrCreateActor(Role.LIBRARIAN);
    const policy = await createDbPolicy({ id: uniqueId('TC_POLICY') });

    // Buoc 1: Goi route DELETE de xoa mem.
    const response = await DELETE(
      jsonRequest(`http://localhost:3000/api/policies/${policy.id}`, undefined, authToken(librarian)) as never,
      { params: Promise.resolve({ id: policy.id }) }
    );

    // Buoc 2: SELECT lai DB de check isDeleted.
    const inDb = await prisma.policy.findUnique({ where: { id: policy.id } });
    expect(response.status).toBe(200);
    expect(inDb!.isDeleted).toBe(true);
    // Buoc 3: Rollback hard delete nam trong afterEach cleanupFinalTestData().
  });

  it('TC_CS_ROUTE_005 - GET /api/policies lay danh sach co search tren DB that', async () => {
    // Ham test: GET /api/policies
    // Duong dan ham: src/app/api/policies/route.ts
    const policy = await createDbPolicy({ id: uniqueId('TC_POLICY'), name: 'FINAL_TEST_COMPLETED Search Policy' });

    // Buoc 1: Goi route GET search theo ten policy vua tao.
    const response = await GET(jsonRequest('http://localhost:3000/api/policies?page=1&limit=10&search=FINAL_TEST_COMPLETED%20Search') as never);
    const json = await response.json();

    // Buoc 2: Check response co policy tu DB that.
    expect(response.status).toBe(200);
    expect(json.data.policies.some((item: { id: string }) => item.id === policy.id)).toBe(true);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_CS_ROUTE_005B - GET /api/policies sap xep theo amount va loc isDeleted=false', async () => {
    // Ham test: GET /api/policies
    // Duong dan ham: src/app/api/policies/route.ts
    const policy = await createDbPolicy({ id: uniqueId('TC_POLICY'), name: 'FINAL_TEST_COMPLETED Sort Policy', amount: 1234 });

    // Buoc 1: Goi route GET voi sortBy/sortOrder/isDeleted.
    const response = await GET(jsonRequest('http://localhost:3000/api/policies?page=1&limit=10&isDeleted=false&sortBy=amount&sortOrder=asc') as never);
    const json = await response.json();

    // Buoc 2: Check response co policy tu DB that.
    expect(response.status).toBe(200);
    expect(json.data.policies.some((item: { id: string }) => item.id === policy.id)).toBe(true);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_CS_ROUTE_005C - POST /api/policies bao loi khi unit khong hop le', async () => {
    // Ham test: POST /api/policies
    // Duong dan ham: src/app/api/policies/route.ts
    const librarian = await findOrCreateActor(Role.LIBRARIAN);

    // Buoc 1: Goi route POST voi unit khong hop le.
    const response = await POST(
      jsonRequest('http://localhost:3000/api/policies', {
        id: uniqueId('TC_POLICY'),
        name: 'FINAL_TEST_COMPLETED Invalid Unit Policy',
        amount: 1000,
        unit: 'MONTHLY',
      }, authToken(librarian)) as never
    );
    const json = await response.json();

    // Buoc 2: Check loi validate.
    expect(response.status).toBe(400);
    expect(json.error).toBe('Unit must be either FIXED or PER_DAY');
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });
  it('TC_CS_ROUTE_006 - GET /api/policies/[id] lay chi tiet policy tu DB that', async () => {
    // Ham test: GET /api/policies/[id]
    // Duong dan ham: src/app/api/policies/[id]/route.ts
    const policy = await createDbPolicy({ id: uniqueId('TC_POLICY'), name: 'FINAL_TEST_COMPLETED Detail Policy' });

    // Buoc 1: Goi route GET chi tiet theo id policy vua tao.
    const response = await GET_ONE(jsonRequest(`http://localhost:3000/api/policies/${policy.id}`) as never, {
      params: Promise.resolve({ id: policy.id }),
    });
    const json = await response.json();

    // Buoc 2: Check response tra ve dung policy tu DB that.
    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.id).toBe(policy.id);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_CS_ROUTE_007 - GET /api/policies/[id] bao loi khi id khong ton tai', async () => {
    // Ham test: GET /api/policies/[id]
    // Duong dan ham: src/app/api/policies/[id]/route.ts
    const response = await GET_ONE(jsonRequest('http://localhost:3000/api/policies/NOT_FOUND_POLICY') as never, {
      params: Promise.resolve({ id: 'NOT_FOUND_POLICY' }),
    });
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.success).toBe(false);
  });

  it('TC_CS_ROUTE_008 - PUT /api/policies/[id] bao loi khi amount am', async () => {
    // Ham test: PUT /api/policies/[id]
    // Duong dan ham: src/app/api/policies/[id]/route.ts
    const librarian = await findOrCreateActor(Role.LIBRARIAN);
    const policy = await createDbPolicy({ id: uniqueId('TC_POLICY') });

    // Buoc 1: Goi route PUT voi amount am.
    const response = await PUT(
      jsonRequest(`http://localhost:3000/api/policies/${policy.id}`, { amount: -1 }, authToken(librarian)) as never,
      { params: Promise.resolve({ id: policy.id }) }
    );
    const json = await response.json();

    // Buoc 2: Check loi validate va DB khong doi amount thanh am.
    const inDb = await prisma.policy.findUnique({ where: { id: policy.id } });
    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
    expect(inDb!.amount).not.toBe(-1);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_CS_ROUTE_009 - DELETE /api/policies/[id] bao loi khi policy khong ton tai', async () => {
    // Ham test: DELETE /api/policies/[id]
    // Duong dan ham: src/app/api/policies/[id]/route.ts
    const librarian = await findOrCreateActor(Role.LIBRARIAN);
    const response = await DELETE(
      jsonRequest('http://localhost:3000/api/policies/NOT_FOUND_POLICY', undefined, authToken(librarian)) as never,
      { params: Promise.resolve({ id: 'NOT_FOUND_POLICY' }) }
    );
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.success).toBe(false);
  });

  it('TC_CS_ROUTE_010_KNOWN_FAIL - POST /api/policies phai tu choi khi noi dung trung policy cu nhung khac id', async () => {
    // Ham test: POST /api/policies
    // Duong dan ham: src/app/api/policies/route.ts
    // Ghi chu: Case nay co chu dich FAIL neu code chi check trung id ma chua check trung name/amount/unit.
    const librarian = await findOrCreateActor(Role.LIBRARIAN);
    const existing = await createDbPolicy({
      id: uniqueId('TC_POLICY'),
      name: 'FINAL_TEST_COMPLETED Duplicate Content Policy',
      amount: 80,
      unit: Unit.FIXED,
    });
    const newId = uniqueId('TC_POLICY');

    // Buoc 1: SELECT policy da co lam du lieu nen.
    const inDbBefore = await prisma.policy.findUnique({ where: { id: existing.id } });
    expect(inDbBefore).not.toBeNull();

    // Buoc 2: Goi route POST voi id khac nhung name/amount/unit trung.
    const response = await POST(
      jsonRequest('http://localhost:3000/api/policies', {
        id: newId,
        name: existing.name,
        amount: existing.amount,
        unit: existing.unit,
      }, authToken(librarian)) as never
    );
    const json = await response.json();

    // Buoc 3: Ky vong nghiep vu: khong cho tao policy trung noi dung.
    const created = await prisma.policy.findUnique({ where: { id: newId } });
    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
    expect(created).toBeNull();
    // Buoc 4: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_CS_ROUTE_011_KNOWN_FAIL - PUT /api/policies/[id] phai tu choi khi sua thanh noi dung trung policy khac', async () => {
    // Ham test: PUT /api/policies/[id]
    // Duong dan ham: src/app/api/policies/[id]/route.ts
    // Ghi chu: Case nay co chu dich FAIL neu code chua check trung name/amount/unit khi update.
    const librarian = await findOrCreateActor(Role.LIBRARIAN);
    const existing = await createDbPolicy({
      id: uniqueId('TC_POLICY'),
      name: 'FINAL_TEST_COMPLETED Existing Policy',
      amount: 90,
      unit: Unit.FIXED,
    });
    const target = await createDbPolicy({
      id: uniqueId('TC_POLICY'),
      name: 'FINAL_TEST_COMPLETED Target Policy',
      amount: 1000,
      unit: Unit.PER_DAY,
    });

    // Buoc 1: SELECT 2 policy that trong DB de lam du lieu nen.
    const before = await prisma.policy.findMany({ where: { id: { in: [existing.id, target.id] } } });
    expect(before).toHaveLength(2);

    // Buoc 2: Goi route PUT sua target thanh noi dung trung existing.
    const response = await PUT(
      jsonRequest(`http://localhost:3000/api/policies/${target.id}`, {
        name: existing.name,
        amount: existing.amount,
        unit: existing.unit,
      }, authToken(librarian)) as never,
      { params: Promise.resolve({ id: target.id }) }
    );
    const json = await response.json();

    // Buoc 3: Ky vong nghiep vu: update bi tu choi va target van giu noi dung cu.
    const targetAfter = await prisma.policy.findUnique({ where: { id: target.id } });
    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
    expect(targetAfter!.name).toBe(target.name);
    expect(targetAfter!.amount).toBe(target.amount);
    expect(targetAfter!.unit).toBe(target.unit);
    // Buoc 4: Rollback nam trong afterEach cleanupFinalTestData().
  });
});

