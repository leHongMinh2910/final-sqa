import { GET as GET_PAYMENTS } from '@/app/api/payments/route';
import { GET as GET_POLICIES, POST as POST_POLICY } from '@/app/api/policies/route';
import { POST as POST_REVIEW } from '@/app/api/reviews/route';
import { GET as GET_REVIEW_STATS } from '@/app/api/reviews/stats/[bookId]/route';
import { DELETE as DELETE_USERS } from '@/app/api/users/bulk-delete/route';
import { POST as POST_USER } from '@/app/api/users/route';
import { prisma } from '@/lib/prisma';
import { GorseService } from '@/services/gorse.service';
import { UserService } from '@/services/user.service';
import { Role } from '@prisma/client';
import { expectNoDbMutation, resetUnitMocks } from '../helpers/mock-prisma';

jest.mock('@/lib/prisma', () => ({
  prisma: {
    policy: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    review: {
      findFirst: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
      groupBy: jest.fn(),
    },
    book: {
      findFirst: jest.fn(),
    },
    user: {
      findFirst: jest.fn(),
    },
    payment: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  },
}));

jest.mock('@/lib/utils', () => {
  const apiUtils = jest.requireActual('@/lib/utils/api-utils');
  return {
    handleRouteError: apiUtils.handleRouteError,
    isValidEmail: apiUtils.isValidEmail,
    parseIntParam: apiUtils.parseIntParam,
    parsePaginationParams: apiUtils.parsePaginationParams,
    sanitizeString: apiUtils.sanitizeString,
    successResponse: apiUtils.successResponse,
    validateRequiredFields: apiUtils.validateRequiredFields,
  };
});

jest.mock('@/middleware/auth.middleware', () => ({
  requireAuth: (handler: Function) => handler,
  requireLibrarian: (handler: Function) => handler,
}));

jest.mock('@/services/gorse.service', () => ({
  GorseService: {
    createFeedback: jest.fn(),
    insertFeedback: jest.fn(),
  },
}));

jest.mock('@/services/user.service', () => ({
  UserService: {
    createUser: jest.fn(),
    getUsersByIds: jest.fn(),
    deleteBulkUsers: jest.fn(),
  },
}));

function jsonRequest(url: string, body?: unknown, user = { id: 99, role: Role.ADMIN }) {
  return {
    url,
    user,
    json: jest.fn().mockResolvedValue(body),
  } as any;
}

async function readJson(response: Response) {
  return {
    status: response.status,
    body: await response.json(),
  };
}

const policyModel = prisma.policy as unknown as Record<string, jest.Mock>;
const reviewModel = prisma.review as unknown as Record<string, jest.Mock>;
const bookModel = prisma.book as unknown as Record<string, jest.Mock>;
const userModel = prisma.user as unknown as Record<string, jest.Mock>;
const paymentModel = prisma.payment as unknown as Record<string, jest.Mock>;

describe('unit/routes - policies', () => {
  beforeEach(() => {
    resetUnitMocks(policyModel);
  });

  it('TC_ROUTE_POLICY_001 - GET applies search, sort and pagination', async () => {
    const policy = { id: 'LATE_RETURN', name: 'Late return', amount: 5000, unit: 'PER_DAY' };
    policyModel.findMany.mockResolvedValue([policy]);
    policyModel.count.mockResolvedValue(1);

    const response = await GET_POLICIES(
      jsonRequest('http://localhost:3000/api/policies?page=2&limit=5&search=late&sortBy=name&sortOrder=asc')
    );
    const { status, body } = await readJson(response as Response);

    expect(status).toBe(200);
    expect(body.data.policies).toEqual([policy]);
    expect(policyModel.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { OR: [{ name: { contains: 'late' } }, { id: { contains: 'late' } }] },
        skip: 5,
        take: 5,
        orderBy: { name: 'asc' },
      })
    );
  });

  it('TC_ROUTE_POLICY_002 - POST creates policy after uniqueness check', async () => {
    policyModel.findUnique.mockResolvedValue(null);
    policyModel.create.mockResolvedValue({ id: 'WORN_BOOK', name: 'Worn book', amount: 50, unit: 'FIXED' });

    const response = await POST_POLICY(
      jsonRequest('http://localhost:3000/api/policies', {
        id: ' WORN_BOOK ',
        name: ' Worn book ',
        amount: 50,
        unit: 'FIXED',
      })
    );
    const { status, body } = await readJson(response as Response);

    expect(status).toBe(201);
    expect(body.success).toBe(true);
    expect(policyModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          id: 'WORN_BOOK',
          name: 'Worn book',
          amount: 50,
          unit: 'FIXED',
          isDeleted: false,
        },
      })
    );
  });

  it('TC_ROUTE_POLICY_003 - POST duplicate policy rolls back create', async () => {
    policyModel.findUnique.mockResolvedValue({ id: 'LATE_RETURN' });

    const response = await POST_POLICY(
      jsonRequest('http://localhost:3000/api/policies', {
        id: 'LATE_RETURN',
        name: 'Late return',
        amount: 5000,
        unit: 'PER_DAY',
      })
    );
    const { status, body } = await readJson(response as Response);

    expect(status).toBe(400);
    expect(body.error).toContain('already exists');
    expectNoDbMutation(policyModel.create);
  });
});

describe('unit/routes - reviews and review stats', () => {
  beforeEach(() => {
    resetUnitMocks(reviewModel, bookModel, userModel);
    (GorseService.createFeedback as jest.Mock).mockReset();
    (GorseService.insertFeedback as jest.Mock).mockReset();
  });

  it('TC_ROUTE_REVIEW_001 - POST creates review and sends feedback for rating >= 4', async () => {
    const review = { id: 1, userId: 1, bookId: 10, rating: 5, reviewDate: new Date('2026-01-01') };
    reviewModel.findFirst.mockResolvedValue(null);
    bookModel.findFirst.mockResolvedValue({ id: 10 });
    userModel.findFirst.mockResolvedValue({ id: 1 });
    reviewModel.create.mockResolvedValue(review);
    (GorseService.createFeedback as jest.Mock).mockReturnValue({ UserId: '1', ItemId: '10' });
    (GorseService.insertFeedback as jest.Mock).mockResolvedValue(undefined);

    const response = await POST_REVIEW(
      jsonRequest('http://localhost:3000/api/reviews', {
        userId: 1,
        bookId: 10,
        rating: 5,
        reviewText: ' Hay <script> ',
      })
    );
    const { status } = await readJson(response as Response);

    expect(status).toBe(201);
    expect(reviewModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 1,
          bookId: 10,
          rating: 5,
          reviewText: 'Hay script',
        }),
      })
    );
    expect(GorseService.insertFeedback).toHaveBeenCalled();
  });

  it('TC_ROUTE_REVIEW_002 - POST invalid rating rolls back create', async () => {
    const response = await POST_REVIEW(
      jsonRequest('http://localhost:3000/api/reviews', { userId: 1, bookId: 10, rating: 6 })
    );
    const { status, body } = await readJson(response as Response);

    expect(status).toBe(400);
    expect(body.error).toContain('Rating must be between 1 and 5');
    expectNoDbMutation(reviewModel.create);
  });

  it('TC_ROUTE_REVIEW_003 - stats returns complete 5-star distribution', async () => {
    bookModel.findFirst.mockResolvedValue({ id: 10 });
    reviewModel.count.mockResolvedValue(4);
    reviewModel.aggregate.mockResolvedValue({ _avg: { rating: 4.25 } });
    reviewModel.groupBy.mockResolvedValue([
      { rating: 5, _count: { rating: 2 } },
      { rating: 4, _count: { rating: 1 } },
      { rating: 3, _count: { rating: 1 } },
    ]);

    const response = await GET_REVIEW_STATS(jsonRequest('http://localhost'), {
      params: Promise.resolve({ bookId: '10' }),
    });
    const { status, body } = await readJson(response as Response);

    expect(status).toBe(200);
    expect(body.data.averageRating).toBe(4.3);
    expect(body.data.ratingDistribution).toEqual([
      { rating: 5, count: 2, percentage: 50 },
      { rating: 4, count: 1, percentage: 25 },
      { rating: 3, count: 1, percentage: 25 },
      { rating: 2, count: 0, percentage: 0 },
      { rating: 1, count: 0, percentage: 0 },
    ]);
  });
});

describe('unit/routes - payments and user bulk delete', () => {
  beforeEach(() => {
    resetUnitMocks(paymentModel);
    Object.values(UserService).forEach(fn => {
      if (jest.isMockFunction(fn)) fn.mockReset();
    });
  });

  it('TC_ROUTE_PAYMENT_001 - GET applies violation filters without DB mutation', async () => {
    paymentModel.findMany.mockResolvedValue([{ id: 1, policyId: 'DAMAGED_BOOK', amount: 100000 }]);
    paymentModel.count.mockResolvedValue(1);

    const response = await GET_PAYMENTS(
      jsonRequest('http://localhost:3000/api/payments?page=1&limit=10&search=DAMAGED&isPaid=false&sortBy=amount&sortOrder=desc')
    );
    const { status, body } = await readJson(response as Response);

    expect(status).toBe(200);
    expect(body.data.pagination.total).toBe(1);
    expect(paymentModel.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isDeleted: false,
          isPaid: false,
          OR: expect.any(Array),
        }),
        orderBy: { amount: 'desc' },
      })
    );
  });

  it('TC_ROUTE_USER_001 - DELETE invalid ids rolls back service delete', async () => {
    const response = await DELETE_USERS(
      jsonRequest('http://localhost:3000/api/users/bulk-delete', { ids: [] })
    );
    const { status, body } = await readJson(response as Response);

    expect(status).toBe(400);
    expect(body.error).toContain('User IDs array is required');
    expect(UserService.deleteBulkUsers).not.toHaveBeenCalled();
  });

  it('TC_ROUTE_USER_002 - DELETE prevents self deletion before service mutation', async () => {
    const response = await DELETE_USERS(
      jsonRequest('http://localhost:3000/api/users/bulk-delete', { ids: [99] }, { id: 99, role: Role.ADMIN })
    );
    const { status, body } = await readJson(response as Response);

    expect(status).toBe(403);
    expect(body.error).toContain('cannot delete your own account');
    expect(UserService.deleteBulkUsers).not.toHaveBeenCalled();
  });

  it('TC_ROUTE_USER_003 - POST normalizes data before creating user', async () => {
    (UserService.createUser as jest.Mock).mockResolvedValue({ id: 1, email: 'a@example.com' });

    const response = await POST_USER(
      jsonRequest('http://localhost:3000/api/users', {
        fullName: ' Nguyen Van A ',
        email: 'A@EXAMPLE.COM',
        password: 'secret123',
        phoneNumber: ' 0900000000 ',
        address: ' Ha Noi ',
        role: Role.READER,
      })
    );
    const { status } = await readJson(response as Response);

    expect(status).toBe(201);
    expect(UserService.createUser).toHaveBeenCalledWith({
      fullName: 'Nguyen Van A',
      email: 'a@example.com',
      password: 'secret123',
      phoneNumber: '0900000000',
      address: 'Ha Noi',
      role: Role.READER,
    });
  });
});
