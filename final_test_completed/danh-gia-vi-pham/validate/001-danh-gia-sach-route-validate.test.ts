import { POST } from '@/app/api/reviews/route';
import { prisma } from '@/lib/prisma';
import { Role } from '@prisma/client';
import { authToken, cleanupFinalTestData, createBookForReview, createDbUser, jsonRequest } from '../../_helpers/db-test-utils';

afterEach(async () => {
  await cleanupFinalTestData();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Danh gia sach - validate route input - DB thuc khi can auth', () => {
  it('TC_DG_VALIDATE_001 - POST /api/reviews bao loi rating ngoai 1 den 5 va khong ghi DB', async () => {
    // Ham test: POST /api/reviews validation rating
    // Duong dan ham: src/app/api/reviews/route.ts
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Invalid Rating User' });
    const { book } = await createBookForReview();

    // Buoc 1: SELECT dem review truoc khi goi route.
    const beforeCount = await prisma.review.count({ where: { userId: user.id, bookId: book.id } });

    // Buoc 2: Goi route POST voi rating = 6.
    const response = await POST(
      jsonRequest('http://localhost:3000/api/reviews', { userId: user.id, bookId: book.id, rating: 6 }, authToken(user)) as never
    );
    const json = await response.json();

    // Buoc 3: Check loi validate va DB khong co review moi.
    const afterCount = await prisma.review.count({ where: { userId: user.id, bookId: book.id } });
    expect(response.status).toBe(400);
    expect(json.error).toBe('Rating must be between 1 and 5!');
    expect(afterCount).toBe(beforeCount);
    // Buoc 4: Rollback user/book test nam trong afterEach cleanupFinalTestData().
  });
});
