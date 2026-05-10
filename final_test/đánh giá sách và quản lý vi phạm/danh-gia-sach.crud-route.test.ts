import { DELETE, GET as GET_ONE, PUT } from '@/app/api/reviews/[id]/route';
import { GET as GET_STATS } from '@/app/api/reviews/stats/[bookId]/route';
import { GET, POST } from '@/app/api/reviews/route';
import { prisma } from '@/lib/prisma';
import { GorseService } from '@/services/gorse.service';

jest.mock('@/lib/prisma', () => ({
  prisma: {
    review: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      aggregate: jest.fn(),
      groupBy: jest.fn(),
    },
    book: {
      findFirst: jest.fn(),
    },
    user: {
      findFirst: jest.fn(),
    },
  },
}));

jest.mock('@/middleware/auth.middleware', () => ({
  requireAuth: (handler: unknown) => handler,
}));

jest.mock('@/services/gorse.service', () => ({
  GorseService: {
    createFeedback: jest.fn(),
    insertFeedback: jest.fn(),
  },
}));

jest.mock('@/lib/utils', () => {
  const { NextResponse } = require('next/server');
  return {
    handleRouteError: (error: unknown) => {
      const err = error as { message?: string; statusCode?: number };
      return NextResponse.json(
        { success: false, error: err.message || 'Internal server error' },
        { status: err.statusCode || 500 }
      );
    },
    parseIntParam: (param: string | null, defaultValue = 0) => {
      if (!param) return defaultValue;
      const parsed = parseInt(param, 10);
      return Number.isNaN(parsed) ? defaultValue : parsed;
    },
    parsePaginationParams: (searchParams: URLSearchParams) => {
      const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
      const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10', 10)));
      const search = searchParams.get('search') || '';
      return { page, limit, search, skip: (page - 1) * limit };
    },
    sanitizeString: (input: string) => input.trim().replace(/[<>]/g, ''),
    successResponse: (data: unknown, message?: string, status = 200) =>
      NextResponse.json({ success: true, data, message }, { status }),
    validateRequiredFields: (data: Record<string, unknown>, requiredFields: string[]) => {
      for (const field of requiredFields) {
        if (!data[field] || (typeof data[field] === 'string' && data[field].trim() === '')) {
          return `Missing required field: ${field}`;
        }
      }
      return null;
    },
  };
});

const review = {
  id: 1,
  userId: 1,
  bookId: 10,
  rating: 5,
  reviewText: 'Sach rat hay',
  reviewDate: new Date('2026-01-01T00:00:00Z'),
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  isDeleted: false,
  user: {
    id: 1,
    fullName: 'Nguyen Van A',
    email: 'a@example.com',
    avatarUrl: null,
  },
};

function jsonRequest(url: string, body?: unknown, userId = 1) {
  return {
    url,
    user: {
      id: userId,
      fullName: 'Nguyen Van A',
      email: 'a@example.com',
      role: 'READER',
    },
    json: jest.fn().mockResolvedValue(body),
    headers: new Headers({ 'content-type': 'application/json' }),
  } as never;
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe('Danh gia sach CRUD - API route', () => {
  it('TC_REVIEW_CRUD_001 - lay danh sach review co filter bookId, rating va phan trang', async () => {
    // Ham test: GET /api/reviews
    // Duong dan ham: src/app/api/reviews/route.ts
    (prisma.review.findMany as jest.Mock).mockResolvedValue([review]);
    (prisma.review.count as jest.Mock).mockResolvedValue(1);

    const response = await GET(
      jsonRequest('http://localhost:3000/api/reviews?page=2&limit=5&bookId=10&rating=5&sortBy=rating&sortOrder=desc')
    );
    const json = await response.json();

    expect(prisma.review.findMany).toHaveBeenCalledWith({
      where: { isDeleted: false, bookId: 10, rating: 5 },
      skip: 5,
      take: 5,
      orderBy: { rating: 'desc' },
      select: expect.objectContaining({
        id: true,
        userId: true,
        bookId: true,
        rating: true,
      }),
    });
    expect(json.success).toBe(true);
    expect(json.data.pagination).toEqual({ page: 2, limit: 5, total: 1, totalPages: 1 });
  });

  it('TC_REVIEW_CRUD_002 - tao review thanh cong khi rating hop le va user chua review sach', async () => {
    // Ham test: POST /api/reviews
    // Duong dan ham: src/app/api/reviews/route.ts
    (prisma.review.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.book.findFirst as jest.Mock).mockResolvedValue({ id: 10 });
    (prisma.user.findFirst as jest.Mock).mockResolvedValue({ id: 1 });
    (prisma.review.create as jest.Mock).mockResolvedValue(review);
    (GorseService.createFeedback as jest.Mock).mockReturnValue({ UserId: '1', ItemId: '10' });
    (GorseService.insertFeedback as jest.Mock).mockResolvedValue(undefined);

    const response = await POST(
      jsonRequest('http://localhost:3000/api/reviews', {
        userId: 1,
        bookId: 10,
        rating: 5,
        reviewText: ' <b>Sach rat hay</b> ',
      })
    );
    const json = await response.json();

    expect(prisma.review.create).toHaveBeenCalledWith({
      data: {
        userId: 1,
        bookId: 10,
        rating: 5,
        reviewText: 'bSach rat hay/b',
        reviewDate: expect.any(Date),
      },
      select: expect.objectContaining({ id: true, userId: true, bookId: true }),
    });
    expect(GorseService.insertFeedback).toHaveBeenCalled();
    expect(response.status).toBe(201);
    expect(json.success).toBe(true);
  });

  it('TC_REVIEW_CRUD_003 - tao review that bai khi rating ngoai khoang 1 den 5', async () => {
    // Ham test: POST /api/reviews
    // Duong dan ham: src/app/api/reviews/route.ts
    const response = await POST(
      jsonRequest('http://localhost:3000/api/reviews', {
        userId: 1,
        bookId: 10,
        rating: 6,
      })
    );
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Rating must be between 1 and 5!');
    expect(prisma.review.create).not.toHaveBeenCalled();
  });

  it('TC_REVIEW_CRUD_004 - tao review that bai khi user da review sach nay', async () => {
    // Ham test: POST /api/reviews
    // Duong dan ham: src/app/api/reviews/route.ts
    (prisma.review.findFirst as jest.Mock).mockResolvedValue(review);

    const response = await POST(
      jsonRequest('http://localhost:3000/api/reviews', {
        userId: 1,
        bookId: 10,
        rating: 4,
      })
    );
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('User has already reviewed this book!');
    expect(prisma.review.create).not.toHaveBeenCalled();
  });

  it('TC_REVIEW_CRUD_004B - tao review that bai khi userId trong body khac user dang dang nhap', async () => {
    // Ham test: POST /api/reviews
    // Duong dan ham: src/app/api/reviews/route.ts
    // Ghi chu: Test nay dang FAIL vi code hien tai tin userId tu body, chua rang buoc userId voi token dang dang nhap.
    (prisma.review.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.book.findFirst as jest.Mock).mockResolvedValue({ id: 10 });
    (prisma.user.findFirst as jest.Mock).mockResolvedValue({ id: 2 });
    (prisma.review.create as jest.Mock).mockResolvedValue({
      ...review,
      userId: 2,
    });

    const response = await POST(
      jsonRequest(
        'http://localhost:3000/api/reviews',
        {
          userId: 2,
          bookId: 10,
          rating: 4,
        },
        1
      )
    );
    const json = await response.json();

    expect(response.status).toBe(403);
    expect(json.success).toBe(false);
    expect(json.error).toBe('Cannot create review for another user');
    expect(prisma.review.create).not.toHaveBeenCalled();
  });

  it('TC_REVIEW_CRUD_005 - lay chi tiet review theo id thanh cong', async () => {
    // Ham test: GET /api/reviews/[id]
    // Duong dan ham: src/app/api/reviews/[id]/route.ts
    (prisma.review.findFirst as jest.Mock).mockResolvedValue({
      ...review,
      book: { id: 10, title: 'Clean Code', coverImageUrl: null },
    });

    const response = await GET_ONE(jsonRequest('http://localhost:3000/api/reviews/1'), {
      params: Promise.resolve({ id: '1' }),
    });
    const json = await response.json();

    expect(prisma.review.findFirst).toHaveBeenCalledWith({
      where: { id: 1, isDeleted: false },
      select: expect.objectContaining({
        id: true,
        user: expect.any(Object),
        book: expect.any(Object),
      }),
    });
    expect(json.success).toBe(true);
  });

  it('TC_REVIEW_CRUD_006 - sua review thanh cong khi rating hop le', async () => {
    // Ham test: PUT /api/reviews/[id]
    // Duong dan ham: src/app/api/reviews/[id]/route.ts
    (prisma.review.findFirst as jest.Mock).mockResolvedValue({ id: 1 });
    (prisma.review.update as jest.Mock).mockResolvedValue({ ...review, rating: 3 });

    const response = await PUT(
      jsonRequest('http://localhost:3000/api/reviews/1', {
        rating: 3,
        reviewText: ' Cap nhat danh gia ',
      }),
      { params: Promise.resolve({ id: '1' }) }
    );
    const json = await response.json();

    expect(prisma.review.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: {
        rating: 3,
        reviewText: 'Cap nhat danh gia',
      },
      select: expect.objectContaining({ id: true, rating: true }),
    });
    expect(json.success).toBe(true);
  });

  it('TC_REVIEW_CRUD_007 - xoa mem review thanh cong khi review ton tai', async () => {
    // Ham test: DELETE /api/reviews/[id]
    // Duong dan ham: src/app/api/reviews/[id]/route.ts
    (prisma.review.findFirst as jest.Mock).mockResolvedValue({ id: 1 });
    (prisma.review.update as jest.Mock).mockResolvedValue({ ...review, isDeleted: true });

    const response = await DELETE(jsonRequest('http://localhost:3000/api/reviews/1'), {
      params: Promise.resolve({ id: '1' }),
    });
    const json = await response.json();

    expect(prisma.review.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { isDeleted: true },
    });
    expect(json.success).toBe(true);
  });

  it('TC_REVIEW_STATS_001 - tinh thong ke review gom average va day du phan phoi 5 sao den 1 sao', async () => {
    // Ham test: GET /api/reviews/stats/[bookId]
    // Duong dan ham: src/app/api/reviews/stats/[bookId]/route.ts
    (prisma.book.findFirst as jest.Mock).mockResolvedValue({ id: 10 });
    (prisma.review.count as jest.Mock).mockResolvedValue(4);
    (prisma.review.aggregate as jest.Mock).mockResolvedValue({ _avg: { rating: 4.25 } });
    (prisma.review.groupBy as jest.Mock).mockResolvedValue([
      { rating: 5, _count: { rating: 2 } },
      { rating: 4, _count: { rating: 1 } },
      { rating: 3, _count: { rating: 1 } },
    ]);

    const response = await GET_STATS(jsonRequest('http://localhost:3000/api/reviews/stats/10'), {
      params: Promise.resolve({ bookId: '10' }),
    });
    const json = await response.json();

    expect(json.data).toEqual({
      totalReviews: 4,
      averageRating: 4.3,
      ratingDistribution: [
        { rating: 5, count: 2, percentage: 50 },
        { rating: 4, count: 1, percentage: 25 },
        { rating: 3, count: 1, percentage: 25 },
        { rating: 2, count: 0, percentage: 0 },
        { rating: 1, count: 0, percentage: 0 },
      ],
    });
  });
});
