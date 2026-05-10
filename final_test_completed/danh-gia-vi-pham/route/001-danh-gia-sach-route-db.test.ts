import { DELETE, PUT } from '@/app/api/reviews/[id]/route';
import { GET, POST } from '@/app/api/reviews/route';
import { GET as GET_ONE } from '@/app/api/reviews/[id]/route';
import { prisma } from '@/lib/prisma';
import { Role } from '@prisma/client';
import { authToken, cleanupFinalTestData, createBookForReview, createDbUser, findBookWithoutReview, jsonRequest } from '../../_helpers/db-test-utils';

afterEach(async () => {
  await cleanupFinalTestData();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Danh gia sach - route - DB thuc va rollback', () => {
  it('TC_DG_ROUTE_001 - POST /api/reviews tao review thanh cong tren DB that va rollback xoa review', async () => {
    // Ham test: POST /api/reviews
    // Duong dan ham: src/app/api/reviews/route.ts
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Review User' });
    let book = await findBookWithoutReview(user.id);
    let createdBook: Awaited<ReturnType<typeof createBookForReview>> | null = null;
    if (!book) {
      createdBook = await createBookForReview();
      book = createdBook.book;
    }

    try {
      // Buoc 1: SELECT user va book that, dam bao user chua review book nay.
      const existingReview = await prisma.review.findFirst({ where: { userId: user.id, bookId: book.id, isDeleted: false } });
      expect(existingReview).toBeNull();

      // Buoc 2: Goi route POST tao review rating 3 de khong phat sinh sync Gorse.
      const response = await POST(
        jsonRequest('http://localhost:3000/api/reviews', {
          userId: user.id,
          bookId: book.id,
          rating: 3,
          reviewText: 'FINAL_TEST_COMPLETED Review text',
        }, authToken(user)) as never
      );
      const json = await response.json();

      // Buoc 3: SELECT lai DB de xac nhan review da them.
      const inDb = await prisma.review.findFirst({ where: { userId: user.id, bookId: book.id, reviewText: 'FINAL_TEST_COMPLETED Review text' } });
      expect(response.status).toBe(201);
      expect(json.success).toBe(true);
      expect(inDb).not.toBeNull();
    } finally {
      // Buoc 4: Rollback xoa review/user/book test neu co.
      await prisma.review.deleteMany({ where: { userId: user.id, bookId: book.id } });
      if (createdBook) {
        await prisma.book.deleteMany({ where: { id: createdBook.book.id } });
        await prisma.author.deleteMany({ where: { id: createdBook.author.id } });
      }
      await prisma.user.deleteMany({ where: { id: user.id } });
    }
  });

  it('TC_DG_ROUTE_002 - POST /api/reviews that bai khi user da review sach va khong tao ban ghi moi', async () => {
    // Ham test: POST /api/reviews
    // Duong dan ham: src/app/api/reviews/route.ts
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Duplicate Review User' });
    const { book } = await createBookForReview();
    await prisma.review.create({ data: { userId: user.id, bookId: book.id, rating: 4, reviewText: 'FINAL_TEST_COMPLETED Existing Review', reviewDate: new Date() } });

    // Buoc 1: SELECT review da co cua user/book.
    const beforeCount = await prisma.review.count({ where: { userId: user.id, bookId: book.id, isDeleted: false } });
    expect(beforeCount).toBe(1);

    // Buoc 2: Goi route POST them review trung user/book.
    const response = await POST(
      jsonRequest('http://localhost:3000/api/reviews', { userId: user.id, bookId: book.id, rating: 5 }, authToken(user)) as never
    );
    const json = await response.json();

    // Buoc 3: Check loi va DB khong tang so review.
    const afterCount = await prisma.review.count({ where: { userId: user.id, bookId: book.id, isDeleted: false } });
    expect(response.status).toBe(400);
    expect(json.error).toBe('User has already reviewed this book!');
    expect(afterCount).toBe(1);
    // Buoc 4: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_DG_ROUTE_003 - PUT /api/reviews/[id] cap nhat rating va rollback xoa review test', async () => {
    // Ham test: PUT /api/reviews/[id]
    // Duong dan ham: src/app/api/reviews/[id]/route.ts
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Update Review User' });
    const { book } = await createBookForReview();
    const review = await prisma.review.create({ data: { userId: user.id, bookId: book.id, rating: 2, reviewText: 'FINAL_TEST_COMPLETED Review Update', reviewDate: new Date() } });

    // Buoc 1: Goi route PUT update rating.
    const response = await PUT(
      jsonRequest(`http://localhost:3000/api/reviews/${review.id}`, { rating: 5 }, authToken(user)) as never,
      { params: Promise.resolve({ id: String(review.id) }) }
    );

    // Buoc 2: SELECT lai DB de check rating.
    const inDb = await prisma.review.findUnique({ where: { id: review.id } });
    expect(response.status).toBe(200);
    expect(inDb!.rating).toBe(5);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_DG_ROUTE_004 - DELETE /api/reviews/[id] xoa mem review va rollback hard delete', async () => {
    // Ham test: DELETE /api/reviews/[id]
    // Duong dan ham: src/app/api/reviews/[id]/route.ts
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Delete Review User' });
    const { book } = await createBookForReview();
    const review = await prisma.review.create({ data: { userId: user.id, bookId: book.id, rating: 2, reviewText: 'FINAL_TEST_COMPLETED Review Delete', reviewDate: new Date() } });

    // Buoc 1: Goi route DELETE de xoa mem.
    const response = await DELETE(
      jsonRequest(`http://localhost:3000/api/reviews/${review.id}`, undefined, authToken(user)) as never,
      { params: Promise.resolve({ id: String(review.id) }) }
    );

    // Buoc 2: SELECT lai DB de check isDeleted.
    const inDb = await prisma.review.findUnique({ where: { id: review.id } });
    expect(response.status).toBe(200);
    expect(inDb!.isDeleted).toBe(true);
    // Buoc 3: Rollback hard delete nam trong afterEach cleanupFinalTestData().
  });

  it('TC_DG_ROUTE_005 - GET /api/reviews loc theo bookId va rating tren DB that', async () => {
    // Ham test: GET /api/reviews
    // Duong dan ham: src/app/api/reviews/route.ts
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED List Review User' });
    const { book } = await createBookForReview();
    const review = await prisma.review.create({ data: { userId: user.id, bookId: book.id, rating: 5, reviewText: 'FINAL_TEST_COMPLETED Review List', reviewDate: new Date() } });

    // Buoc 1: Goi route GET voi filter bookId/rating.
    const response = await GET(jsonRequest(`http://localhost:3000/api/reviews?page=1&limit=10&bookId=${book.id}&rating=5`) as never);
    const json = await response.json();

    // Buoc 2: Check response co review tu DB that.
    expect(response.status).toBe(200);
    expect(json.data.reviews.some((item: { id: number }) => item.id === review.id)).toBe(true);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_DG_ROUTE_005B - GET /api/reviews loc theo userId va sort reviewDate tren DB that', async () => {
    // Ham test: GET /api/reviews
    // Duong dan ham: src/app/api/reviews/route.ts
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED List By User Review' });
    const { book } = await createBookForReview();
    const review = await prisma.review.create({ data: { userId: user.id, bookId: book.id, rating: 4, reviewText: 'FINAL_TEST_COMPLETED Review User Filter', reviewDate: new Date() } });

    // Buoc 1: Goi route GET voi filter userId va sortBy reviewDate.
    const response = await GET(jsonRequest(`http://localhost:3000/api/reviews?page=1&limit=10&userId=${user.id}&sortBy=reviewDate&sortOrder=asc`) as never);
    const json = await response.json();

    // Buoc 2: Check response co review tu DB that.
    expect(response.status).toBe(200);
    expect(json.data.reviews.some((item: { id: number }) => item.id === review.id)).toBe(true);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_DG_ROUTE_005C - POST /api/reviews bao loi khi bookId khong hop le', async () => {
    // Ham test: POST /api/reviews
    // Duong dan ham: src/app/api/reviews/route.ts
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Invalid BookId User' });

    // Buoc 1: Goi route POST voi bookId = -1.
    const response = await POST(
      jsonRequest('http://localhost:3000/api/reviews', { userId: user.id, bookId: -1, rating: 4 }, authToken(user)) as never
    );
    const json = await response.json();

    // Buoc 2: Check loi validate.
    expect(response.status).toBe(400);
    expect(json.error).toBe('Invalid bookId!');
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_DG_ROUTE_005D - POST /api/reviews bao loi khi book khong ton tai', async () => {
    // Ham test: POST /api/reviews
    // Duong dan ham: src/app/api/reviews/route.ts
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Book Missing User' });

    // Buoc 1: Goi route POST voi bookId khong ton tai.
    const response = await POST(
      jsonRequest('http://localhost:3000/api/reviews', { userId: user.id, bookId: 999999999, rating: 4 }, authToken(user)) as never
    );
    const json = await response.json();

    // Buoc 2: Check loi validate.
    expect(response.status).toBe(400);
    expect(json.error).toBe('Book not found!');
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });
  it('TC_DG_ROUTE_006 - GET /api/reviews/[id] lay chi tiet review tu DB that', async () => {
    // Ham test: GET /api/reviews/[id]
    // Duong dan ham: src/app/api/reviews/[id]/route.ts
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Detail Review User' });
    const { book } = await createBookForReview();
    const review = await prisma.review.create({ data: { userId: user.id, bookId: book.id, rating: 4, reviewText: 'FINAL_TEST_COMPLETED Detail Review', reviewDate: new Date() } });

    // Buoc 1: Goi route GET chi tiet review.
    const response = await GET_ONE(jsonRequest(`http://localhost:3000/api/reviews/${review.id}`) as never, {
      params: Promise.resolve({ id: String(review.id) }),
    });
    const json = await response.json();

    // Buoc 2: Check response tra ve dung review tu DB that.
    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.id).toBe(review.id);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_DG_ROUTE_007 - GET /api/reviews/[id] bao loi khi review khong ton tai', async () => {
    // Ham test: GET /api/reviews/[id]
    // Duong dan ham: src/app/api/reviews/[id]/route.ts
    const response = await GET_ONE(jsonRequest('http://localhost:3000/api/reviews/999999999') as never, {
      params: Promise.resolve({ id: '999999999' }),
    });
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.success).toBe(false);
  });

  it('TC_DG_ROUTE_008 - PUT /api/reviews/[id] bao loi khi rating khong hop le', async () => {
    // Ham test: PUT /api/reviews/[id]
    // Duong dan ham: src/app/api/reviews/[id]/route.ts
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Invalid Update Rating User' });
    const { book } = await createBookForReview();
    const review = await prisma.review.create({ data: { userId: user.id, bookId: book.id, rating: 3, reviewText: 'FINAL_TEST_COMPLETED Invalid Update Rating', reviewDate: new Date() } });

    // Buoc 1: Goi route PUT voi rating = 0.
    const response = await PUT(
      jsonRequest(`http://localhost:3000/api/reviews/${review.id}`, { rating: 0 }, authToken(user)) as never,
      { params: Promise.resolve({ id: String(review.id) }) }
    );
    const json = await response.json();

    // Buoc 2: Check loi validate va DB khong doi rating.
    const inDb = await prisma.review.findUnique({ where: { id: review.id } });
    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
    expect(inDb!.rating).toBe(3);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_DG_ROUTE_009 - DELETE /api/reviews/[id] bao loi khi review khong ton tai', async () => {
    // Ham test: DELETE /api/reviews/[id]
    // Duong dan ham: src/app/api/reviews/[id]/route.ts
    const user = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Delete Missing Review User' });
    const response = await DELETE(
      jsonRequest('http://localhost:3000/api/reviews/999999999', undefined, authToken(user)) as never,
      { params: Promise.resolve({ id: '999999999' }) }
    );
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.success).toBe(false);
    // Buoc 3: Rollback nam trong afterEach cleanupFinalTestData().
  });

  it('TC_DG_ROUTE_010_KNOWN_FAIL - POST /api/reviews phai cam user tao review cho user khac', async () => {
    // Ham test: POST /api/reviews
    // Duong dan ham: src/app/api/reviews/route.ts
    // Ghi chu: Case nay co chu dich FAIL neu route tin userId trong body thay vi request.user.id tu token.
    const loggedInUser = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Logged In Reviewer' });
    const targetUser = await createDbUser(Role.READER, { fullName: 'FINAL_TEST_COMPLETED Target Reviewer' });
    const { book } = await createBookForReview();

    // Buoc 1: SELECT user dang dang nhap, user bi chen id va book that trong DB.
    const users = await prisma.user.findMany({ where: { id: { in: [loggedInUser.id, targetUser.id] } } });
    expect(users).toHaveLength(2);

    // Buoc 2: Goi route POST bang token loggedInUser nhung body lai gui userId cua targetUser.
    const response = await POST(
      jsonRequest('http://localhost:3000/api/reviews', {
        userId: targetUser.id,
        bookId: book.id,
        rating: 3,
        reviewText: 'FINAL_TEST_COMPLETED Should Not Create For Another User',
      }, authToken(loggedInUser)) as never
    );
    const json = await response.json();

    // Buoc 3: Ky vong nghiep vu: bi cam va DB khong tao review cho targetUser.
    const createdForTarget = await prisma.review.findFirst({ where: { userId: targetUser.id, bookId: book.id, isDeleted: false } });
    expect(response.status).toBe(403);
    expect(json.success).toBe(false);
    expect(createdForTarget).toBeNull();
    // Buoc 4: Rollback nam trong afterEach cleanupFinalTestData().
  });
});

