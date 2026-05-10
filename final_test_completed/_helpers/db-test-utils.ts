import { prisma } from '@/lib/prisma';
import { JWTUtils, PasswordUtils } from '@/lib/utils';
import { Role, UserStatus, Unit, BorrowStatus } from '@prisma/client';

export const TEST_PREFIX = 'FINAL_TEST_COMPLETED';

export function uniqueId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function uniqueEmail(prefix = 'user') {
  return `${prefix}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@final-test.local`;
}

export function jsonRequest(url: string, body?: unknown, token?: string): Request {
  return new Request(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function authToken(user: { id: number; email: string; role: Role }) {
  return JWTUtils.generateAccessToken({ userId: user.id, email: user.email, role: user.role });
}

export async function createDbUser(
  role: Role = Role.READER,
  overrides: Partial<{ email: string; fullName: string; phoneNumber: string; address: string }> = {}
) {
  const password = await PasswordUtils.hash('FinalTest@123');
  return prisma.user.create({
    data: {
      fullName: overrides.fullName ?? `${TEST_PREFIX} ${role}`,
      email: overrides.email ?? uniqueEmail(role.toLowerCase()),
      password,
      phoneNumber: overrides.phoneNumber ?? null,
      address: overrides.address ?? null,
      role,
      status: UserStatus.ACTIVE,
    },
  });
}

export async function findOrCreateActor(role: Role.ADMIN | Role.LIBRARIAN | Role.READER) {
  const existing = await prisma.user.findFirst({ where: { role, status: UserStatus.ACTIVE, isDeleted: false } });
  if (existing) return existing;
  return createDbUser(role);
}

export async function createDbPolicy(
  overrides: Partial<{ id: string; name: string; amount: number; unit: Unit; isDeleted: boolean }> = {}
) {
  return prisma.policy.create({
    data: {
      id: overrides.id ?? uniqueId('POLICY'),
      name: overrides.name ?? `${TEST_PREFIX} Policy`,
      amount: overrides.amount ?? 1000,
      unit: overrides.unit ?? Unit.PER_DAY,
      isDeleted: overrides.isDeleted ?? false,
    },
  });
}

export async function findBookWithoutReview(userId: number) {
  const reviewed = await prisma.review.findMany({ where: { userId, isDeleted: false }, select: { bookId: true } });
  const reviewedIds = reviewed.map(item => item.bookId);
  return prisma.book.findFirst({ where: { isDeleted: false, id: { notIn: reviewedIds } } });
}

export async function createBookForReview() {
  const author = await prisma.author.create({ data: { fullName: `${TEST_PREFIX} Author ${Date.now()}` } });
  const book = await prisma.book.create({
    data: {
      authorId: author.id,
      title: `${TEST_PREFIX} Book ${Date.now()}`,
      isbn: uniqueId('ISBN'),
      isDeleted: false,
    },
  });
  return { author, book };
}

export async function createPaymentFixture(userId: number) {
  const policy = await createDbPolicy({
    id: uniqueId('PAYMENT_POLICY'),
    name: `${TEST_PREFIX} Damaged Book`,
    amount: 50000,
    unit: Unit.FIXED,
  });
  const borrowRecord = await prisma.borrowRecord.create({
    data: {
      userId,
      borrowDate: new Date(),
      returnDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      status: BorrowStatus.BORROWED,
    },
  });
  const payment = await prisma.payment.create({
    data: {
      policyId: policy.id,
      borrowRecordId: borrowRecord.id,
      amount: 50000,
      isPaid: false,
      dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
    },
  });
  return { policy, borrowRecord, payment };
}

export async function cleanupFinalTestData() {
  const testUsers = await prisma.user.findMany({
    where: { OR: [{ email: { endsWith: '@final-test.local' } }, { fullName: { startsWith: TEST_PREFIX } }] },
    select: { id: true },
  });
  const userIds = testUsers.map(user => user.id);

  const testPolicies = await prisma.policy.findMany({
    where: {
      OR: [
        { id: { startsWith: 'POLICY_' } },
        { id: { startsWith: 'PAYMENT_POLICY_' } },
        { id: { startsWith: 'TC_POLICY_' } },
        { name: { startsWith: TEST_PREFIX } },
      ],
    },
    select: { id: true },
  });
  const policyIds = testPolicies.map(policy => policy.id);

  const testBooks = await prisma.book.findMany({
    where: { title: { startsWith: TEST_PREFIX } },
    select: { id: true, authorId: true },
  });
  const bookIds = testBooks.map(book => book.id);
  const authorIds = [...new Set(testBooks.map(book => book.authorId))];

  if (userIds.length || bookIds.length) {
    await prisma.review.deleteMany({
      where: { OR: [{ userId: { in: userIds } }, { bookId: { in: bookIds } }, { reviewText: { startsWith: TEST_PREFIX } }] },
    });
  }
  if (userIds.length) {
    const borrowRecords = await prisma.borrowRecord.findMany({ where: { userId: { in: userIds } }, select: { id: true } });
    const borrowIds = borrowRecords.map(item => item.id);
    if (borrowIds.length) await prisma.payment.deleteMany({ where: { borrowRecordId: { in: borrowIds } } });
    await prisma.borrowRecord.deleteMany({ where: { userId: { in: userIds } } });
  }
  if (policyIds.length) await prisma.payment.deleteMany({ where: { policyId: { in: policyIds } } });
  if (policyIds.length) await prisma.policy.deleteMany({ where: { id: { in: policyIds } } });
  if (bookIds.length) await prisma.book.deleteMany({ where: { id: { in: bookIds } } });
  if (authorIds.length) await prisma.author.deleteMany({ where: { id: { in: authorIds } } });
  if (userIds.length) await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}
