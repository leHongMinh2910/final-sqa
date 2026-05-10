import { prisma } from '@/lib/prisma';
import { DELETE, GET as GET_ONE, PUT } from '@/app/api/policies/[id]/route';
import { GET, POST } from '@/app/api/policies/route';

jest.mock('@/lib/prisma', () => ({
  prisma: {
    policy: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  },
}));

jest.mock('@/middleware/auth.middleware', () => ({
  requireLibrarian: (handler: unknown) => handler,
}));

jest.mock('@/lib/utils', () => {
  const { NextResponse } = require('next/server');
  return {
    handleRouteError: (error: unknown) => {
      const err = error as { message?: string; statusCode?: number };
      return NextResponse.json(
        {
          success: false,
          error: err.message || 'Internal server error',
        },
        { status: err.statusCode || 500 }
      );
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

const policy = {
  id: 'LATE_RETURN',
  name: 'Late Return Fee',
  amount: 5000,
  unit: 'PER_DAY',
  isDeleted: false,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

function jsonRequest(url: string, body?: unknown) {
  return {
    url,
    json: jest.fn().mockResolvedValue(body),
    headers: new Headers({ 'content-type': 'application/json' }),
  } as never;
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe('Chinh sach CRUD - API route', () => {
  it('TC_CS_CRUD_001 - lay danh sach chinh sach co search, sort va phan trang', async () => {
    // Ham test: GET /api/policies
    // Duong dan ham: src/app/api/policies/route.ts
    (prisma.policy.findMany as jest.Mock).mockResolvedValue([policy]);
    (prisma.policy.count as jest.Mock).mockResolvedValue(1);

    const response = await GET(
      jsonRequest('http://localhost:3000/api/policies?page=2&limit=5&search=late&sortBy=name&sortOrder=asc')
    );
    const json = await response.json();

    expect(prisma.policy.findMany).toHaveBeenCalledWith({
      where: {
        OR: [{ name: { contains: 'late' } }, { id: { contains: 'late' } }],
      },
      skip: 5,
      take: 5,
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        amount: true,
        unit: true,
        isDeleted: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    expect(json.success).toBe(true);
    expect(json.data.pagination).toEqual({ page: 2, limit: 5, total: 1, totalPages: 1 });
  });

  it('TC_CS_CRUD_002 - them chinh sach thanh cong khi id chua ton tai', async () => {
    // Ham test: POST /api/policies
    // Duong dan ham: src/app/api/policies/route.ts
    (prisma.policy.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.policy.create as jest.Mock).mockResolvedValue(policy);

    const response = await POST(
      jsonRequest('http://localhost:3000/api/policies', {
        id: ' LATE_RETURN ',
        name: ' Late Return Fee ',
        amount: 5000,
        unit: 'PER_DAY',
      })
    );
    const json = await response.json();

    expect(prisma.policy.findUnique).toHaveBeenCalledWith({
      where: { id: ' LATE_RETURN ' },
      select: { id: true },
    });
    expect(prisma.policy.create).toHaveBeenCalledWith({
      data: {
        id: 'LATE_RETURN',
        name: 'Late Return Fee',
        amount: 5000,
        unit: 'PER_DAY',
        isDeleted: false,
      },
      select: {
        id: true,
        name: true,
        amount: true,
        unit: true,
        isDeleted: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    expect(response.status).toBe(201);
    expect(json.success).toBe(true);
  });

  it('TC_CS_CRUD_003 - them chinh sach that bai khi id bi trung unique', async () => {
    // Ham test: POST /api/policies
    // Duong dan ham: src/app/api/policies/route.ts
    (prisma.policy.findUnique as jest.Mock).mockResolvedValue({ id: 'LATE_RETURN' });

    const response = await POST(
      jsonRequest('http://localhost:3000/api/policies', {
        id: 'LATE_RETURN',
        name: 'Late Return Fee',
        amount: 5000,
        unit: 'PER_DAY',
      })
    );
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error).toBe('Policy with this ID already exists');
    expect(prisma.policy.create).not.toHaveBeenCalled();
  });

  it('TC_CS_CRUD_003B - them chinh sach that bai khi noi dung trung chinh sach cu nhung khac id', async () => {
    // Ham test: POST /api/policies
    // Duong dan ham: src/app/api/policies/route.ts
    // Ghi chu: Test nay dang FAIL vi code hien tai chi check trung id, chua check trung name/amount/unit.
    (prisma.policy.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.policy.create as jest.Mock).mockResolvedValue({
      ...policy,
      id: 'LATE_RETURN_COPY',
    });

    const response = await POST(
      jsonRequest('http://localhost:3000/api/policies', {
        id: 'LATE_RETURN_COPY',
        name: 'Late Return Fee',
        amount: 5000,
        unit: 'PER_DAY',
      })
    );
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error).toBe('Policy with same content already exists');
    expect(prisma.policy.create).not.toHaveBeenCalled();
  });

  it('TC_CS_CRUD_004 - them chinh sach that bai khi amount am', async () => {
    // Ham test: POST /api/policies
    // Duong dan ham: src/app/api/policies/route.ts
    const response = await POST(
      jsonRequest('http://localhost:3000/api/policies', {
        id: 'DAMAGE',
        name: 'Damage Fee',
        amount: -1,
        unit: 'FIXED',
      })
    );
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Amount must be greater than or equal to 0');
    expect(prisma.policy.create).not.toHaveBeenCalled();
  });

  it('TC_CS_CRUD_005 - lay chi tiet chinh sach thanh cong theo id', async () => {
    // Ham test: GET /api/policies/[id]
    // Duong dan ham: src/app/api/policies/[id]/route.ts
    (prisma.policy.findFirst as jest.Mock).mockResolvedValue(policy);

    const response = await GET_ONE(jsonRequest('http://localhost:3000/api/policies/LATE_RETURN'), {
      params: Promise.resolve({ id: 'LATE_RETURN' }),
    });
    const json = await response.json();

    expect(prisma.policy.findFirst).toHaveBeenCalledWith({
      where: { id: 'LATE_RETURN' },
      select: {
        id: true,
        name: true,
        amount: true,
        unit: true,
        createdAt: true,
        updatedAt: true,
        isDeleted: true,
      },
    });
    expect(json.success).toBe(true);
    expect(json.data.id).toBe('LATE_RETURN');
  });

  it('TC_CS_CRUD_006 - sua chinh sach thanh cong khi id ton tai', async () => {
    // Ham test: PUT /api/policies/[id]
    // Duong dan ham: src/app/api/policies/[id]/route.ts
    (prisma.policy.findFirst as jest.Mock).mockResolvedValue({ id: 'LATE_RETURN' });
    (prisma.policy.update as jest.Mock).mockResolvedValue({
      ...policy,
      amount: 7000,
    });

    const response = await PUT(
      jsonRequest('http://localhost:3000/api/policies/LATE_RETURN', {
        name: 'Late Return Fee Updated',
        amount: 7000,
        unit: 'PER_DAY',
      }),
      { params: Promise.resolve({ id: 'LATE_RETURN' }) }
    );
    const json = await response.json();

    expect(prisma.policy.update).toHaveBeenCalledWith({
      where: { id: 'LATE_RETURN' },
      data: {
        name: 'Late Return Fee Updated',
        amount: 7000,
        unit: 'PER_DAY',
      },
      select: {
        id: true,
        name: true,
        amount: true,
        unit: true,
        createdAt: true,
        updatedAt: true,
        isDeleted: true,
      },
    });
    expect(json.success).toBe(true);
    expect(json.data.amount).toBe(7000);
  });

  it('TC_CS_CRUD_006B - sua chinh sach that bai khi noi dung trung chinh sach cu nhung khac id', async () => {
    // Ham test: PUT /api/policies/[id]
    // Duong dan ham: src/app/api/policies/[id]/route.ts
    // Ghi chu: Test nay dang FAIL vi code hien tai chi check policy hien tai ton tai, chua check trung name/amount/unit voi policy khac.
    (prisma.policy.findFirst as jest.Mock).mockResolvedValue({ id: 'DAMAGED_BOOK' });
    (prisma.policy.update as jest.Mock).mockResolvedValue({
      ...policy,
      id: 'DAMAGED_BOOK',
      name: 'Late Return Fee',
      amount: 5000,
      unit: 'PER_DAY',
    });

    const response = await PUT(
      jsonRequest('http://localhost:3000/api/policies/DAMAGED_BOOK', {
        name: 'Late Return Fee',
        amount: 5000,
        unit: 'PER_DAY',
      }),
      { params: Promise.resolve({ id: 'DAMAGED_BOOK' }) }
    );
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error).toBe('Policy with same content already exists');
    expect(prisma.policy.update).not.toHaveBeenCalled();
  });

  it('TC_CS_CRUD_007 - sua chinh sach that bai khi amount am', async () => {
    // Ham test: PUT /api/policies/[id]
    // Duong dan ham: src/app/api/policies/[id]/route.ts
    const response = await PUT(
      jsonRequest('http://localhost:3000/api/policies/LATE_RETURN', {
        amount: -1,
      }),
      { params: Promise.resolve({ id: 'LATE_RETURN' }) }
    );
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.error).toBe('Amount must be greater than or equal to 0');
    expect(prisma.policy.update).not.toHaveBeenCalled();
  });

  it('TC_CS_CRUD_008 - xoa mem chinh sach thanh cong khi id ton tai', async () => {
    // Ham test: DELETE /api/policies/[id]
    // Duong dan ham: src/app/api/policies/[id]/route.ts
    (prisma.policy.findFirst as jest.Mock).mockResolvedValue({ id: 'LATE_RETURN' });
    (prisma.policy.update as jest.Mock).mockResolvedValue({
      ...policy,
      isDeleted: true,
    });

    const response = await DELETE(jsonRequest('http://localhost:3000/api/policies/LATE_RETURN'), {
      params: Promise.resolve({ id: 'LATE_RETURN' }),
    });
    const json = await response.json();

    expect(prisma.policy.update).toHaveBeenCalledWith({
      where: { id: 'LATE_RETURN' },
      data: { isDeleted: true },
    });
    expect(json.success).toBe(true);
    expect(json.message).toBe('Policy deleted successfully');
  });
});
