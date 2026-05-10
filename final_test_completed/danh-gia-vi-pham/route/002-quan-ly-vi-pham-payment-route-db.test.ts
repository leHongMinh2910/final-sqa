import { GET as GET_MY_PAYMENTS } from '@/app/api/payments/my/route';
import { GET as GET_PAYMENTS } from '@/app/api/payments/route';
import { prisma } from '@/lib/prisma';
import { Role } from '@prisma/client';
import { authToken, cleanupFinalTestData, createDbUser, createPaymentFixture, jsonRequest } from '../../_helpers/db-test-utils';

afterEach(async () => {
  await cleanupFinalTestData();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Quan ly vi pham - payment route - DB thuc va rollback', () => {
  it('TC_VP_ROUTE_001 - GET /api/payments lay danh sach vi pham theo search va isPaid tu DB that', async () => {
    // Ham test: GET /api/payments
    // Duong dan ham: src/app/api/payments/route.ts
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Payment User' });
    const { policy, payment } = await createPaymentFixture(user.id);

    // Buoc 1: Goi route GET search theo policy id cua payment vua tao.
    const response = await GET_PAYMENTS(jsonRequest(`http://localhost:3000/api/payments?page=1&limit=10&search=${policy.id}&isPaid=false`) as never);
    const json = await response.json();

    // Buoc 2: Check response co payment tu DB that.
    expect(response.status).toBe(200);
    expect(json.data.payments.some((item: { id: number }) => item.id === payment.id)).toBe(true);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_VP_ROUTE_002 - GET /api/payments/my chi tra ve vi pham cua user dang dang nhap', async () => {
    // Ham test: GET /api/payments/my
    // Duong dan ham: src/app/api/payments/my/route.ts
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED My Payment User' });
    const otherUser = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Other Payment User' });
    const ownFixture = await createPaymentFixture(user.id);
    const otherFixture = await createPaymentFixture(otherUser.id);

    // Buoc 1: Tao JWT that cho reader va goi route my payments.
    const response = await GET_MY_PAYMENTS(
      jsonRequest('http://localhost:3000/api/payments/my?page=1&limit=20&isPaid=false', undefined, authToken(user)) as never
    );
    const json = await response.json();

    // Buoc 2: Check chi co payment cua chinh user, khong lay payment cua user khac.
    const ids = json.data.payments.map((item: { id: number }) => item.id);
    expect(response.status).toBe(200);
    expect(ids).toContain(ownFixture.payment.id);
    expect(ids).not.toContain(otherFixture.payment.id);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_VP_ROUTE_003 - GET /api/payments sap xep theo amount va loc isDeleted=false', async () => {
    // Ham test: GET /api/payments
    // Duong dan ham: src/app/api/payments/route.ts
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Payment Sort User' });
    const { payment } = await createPaymentFixture(user.id);

    // Buoc 1: Goi route GET voi sortBy/sortOrder va isDeleted=false.
    const response = await GET_PAYMENTS(jsonRequest('http://localhost:3000/api/payments?page=1&limit=10&isDeleted=false&sortBy=amount&sortOrder=asc') as never);
    const json = await response.json();

    // Buoc 2: Check response co payment tu DB that.
    expect(response.status).toBe(200);
    expect(json.data.payments.some((item: { id: number }) => item.id === payment.id)).toBe(true);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_VP_ROUTE_004 - GET /api/payments/my search theo policy id va sap xep dueDate', async () => {
    // Ham test: GET /api/payments/my
    // Duong dan ham: src/app/api/payments/my/route.ts
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED My Payment Search User' });
    const { policy, payment } = await createPaymentFixture(user.id);

    // Buoc 1: Tao JWT that cho reader va goi route my payments voi search/sort.
    const response = await GET_MY_PAYMENTS(
      jsonRequest(`http://localhost:3000/api/payments/my?page=1&limit=10&search=${policy.id}&sortBy=dueDate&sortOrder=desc`, undefined, authToken(user)) as never
    );
    const json = await response.json();

    // Buoc 2: Check response co payment cua user dang dang nhap.
    expect(response.status).toBe(200);
    expect(json.data.payments.some((item: { id: number }) => item.id === payment.id)).toBe(true);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });
});
