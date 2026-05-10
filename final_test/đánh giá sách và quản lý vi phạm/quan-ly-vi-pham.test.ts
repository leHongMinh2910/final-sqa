import { GET as GET_MY_PAYMENTS } from '@/app/api/payments/my/route';
import { GET as GET_PAYMENTS } from '@/app/api/payments/route';
import { prisma } from '@/lib/prisma';
import {
  conditionToPolicyId,
  getViolationPolicyMetadata,
  policyIdToCondition,
  policyToViolationPolicy,
} from '@/lib/utils/violation-utils';

jest.mock('@/lib/prisma', () => ({
  prisma: {
    payment: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  },
}));

jest.mock('@/middleware/auth.middleware', () => ({
  requireReader: (handler: unknown) => handler,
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
    successResponse: (data: unknown, message?: string, status = 200) =>
      NextResponse.json({ success: true, data, message }, { status }),
  };
});

const payment = {
  id: 1,
  policyId: 'DAMAGED_BOOK',
  borrowRecordId: 100,
  amount: 50000,
  isPaid: false,
  paidAt: null,
  dueDate: new Date('2026-01-05T00:00:00Z'),
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  isDeleted: false,
  policy: {
    id: 'DAMAGED_BOOK',
    name: 'Damaged Book',
  },
  borrowRecord: {
    id: 100,
    user: {
      id: 5,
      fullName: 'Tran Thi B',
      email: 'b@example.com',
    },
  },
};

function request(url: string, userId = 5) {
  return {
    url,
    user: {
      id: userId,
      role: 'READER',
      fullName: 'Tran Thi B',
      email: 'b@example.com',
    },
  } as never;
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe('Quan ly vi pham - violation utils', () => {
  it('TC_VIOLATION_UTIL_001 - chuyen policy DAMAGED_BOOK thanh violation policy co diem va phan tram phat', () => {
    // Ham test: policyToViolationPolicy()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    const result = policyToViolationPolicy({
      id: 'DAMAGED_BOOK',
      name: 'Damaged Book',
      amount: 80,
      unit: 'FIXED',
      isDeleted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    expect(result).toEqual({
      id: 'DAMAGED_BOOK',
      name: 'Damaged Book',
      points: 2,
      penaltyPercent: 80,
    });
  });

  it('TC_VIOLATION_UTIL_002 - tra ve null khi policy khong thuoc nhom vi pham', () => {
    // Ham test: policyToViolationPolicy()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    const result = policyToViolationPolicy({
      id: 'MEMBERSHIP_FEE',
      name: 'Membership Fee',
      amount: 10000,
      unit: 'PER_DAY',
      isDeleted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    expect(result).toBeNull();
  });

  it('TC_VIOLATION_UTIL_003 - lay metadata vi pham theo policy id', () => {
    // Ham test: getViolationPolicyMetadata()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    expect(getViolationPolicyMetadata('LOST_BOOK')).toEqual({
      points: 3,
      penaltyPercent: 100,
    });
  });

  it('TC_VIOLATION_UTIL_004 - map tinh trang sach sang policy id', () => {
    // Ham test: conditionToPolicyId()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    expect(conditionToPolicyId('LOST')).toBe('LOST_BOOK');
    expect(conditionToPolicyId('DAMAGED')).toBe('DAMAGED_BOOK');
    expect(conditionToPolicyId('NEW')).toBeNull();
  });

  it('TC_VIOLATION_UTIL_005 - map policy id sang tinh trang sach', () => {
    // Ham test: policyIdToCondition()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    expect(policyIdToCondition('WORN_BOOK')).toBe('WORN');
    expect(policyIdToCondition('UNKNOWN_POLICY')).toBe('');
  });
});

describe('Quan ly vi pham - payment routes', () => {
  it('TC_VIOLATION_PAYMENT_001 - lay danh sach vi pham co search va filter chua thanh toan', async () => {
    // Ham test: GET /api/payments
    // Duong dan ham: src/app/api/payments/route.ts
    (prisma.payment.findMany as jest.Mock).mockResolvedValue([payment]);
    (prisma.payment.count as jest.Mock).mockResolvedValue(1);

    const response = await GET_PAYMENTS(
      request('http://localhost:3000/api/payments?page=1&limit=10&search=DAMAGED&isPaid=false&sortBy=amount&sortOrder=desc')
    );
    const json = await response.json();

    expect(prisma.payment.findMany).toHaveBeenCalledWith({
      where: {
        isDeleted: false,
        isPaid: false,
        OR: [
          { id: { equals: -1 } },
          { policy: { name: { contains: 'DAMAGED' } } },
          { policy: { id: { contains: 'DAMAGED' } } },
          { borrowRecord: { user: { fullName: { contains: 'DAMAGED' } } } },
          { borrowRecord: { user: { email: { contains: 'DAMAGED' } } } },
        ],
      },
      skip: 0,
      take: 10,
      orderBy: { amount: 'desc' },
      select: expect.objectContaining({
        id: true,
        policyId: true,
        borrowRecordId: true,
      }),
    });
    expect(json.success).toBe(true);
    expect(json.data.pagination.total).toBe(1);
  });

  it('TC_VIOLATION_PAYMENT_002 - doc gia chi lay duoc vi pham cua chinh minh', async () => {
    // Ham test: GET /api/payments/my
    // Duong dan ham: src/app/api/payments/my/route.ts
    (prisma.payment.findMany as jest.Mock).mockResolvedValue([payment]);
    (prisma.payment.count as jest.Mock).mockResolvedValue(1);

    const response = await GET_MY_PAYMENTS(
      request('http://localhost:3000/api/payments/my?page=2&limit=5&isPaid=false', 5)
    );
    const json = await response.json();

    expect(prisma.payment.findMany).toHaveBeenCalledWith({
      where: {
        isDeleted: false,
        borrowRecord: { userId: 5 },
        isPaid: false,
      },
      skip: 5,
      take: 5,
      orderBy: { createdAt: 'desc' },
      select: expect.objectContaining({
        id: true,
        policyId: true,
        borrowRecordId: true,
      }),
    });
    expect(json.success).toBe(true);
    expect(json.data.pagination).toEqual({ page: 2, limit: 5, total: 1, totalPages: 1 });
  });
});
