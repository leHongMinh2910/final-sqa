import { PaymentApi } from '@/api/payment.api';
import { PolicyApi } from '@/api/policy.api';
import { ReviewApi } from '@/api/review.api';
import { UserApi } from '@/api/user.api';
import { fetchWithAuth, getAccessToken, handleJson } from '@/lib/utils';
import { Role, UserStatus } from '@prisma/client';

jest.mock('@/lib/utils', () => ({
  fetchWithAuth: jest.fn(),
  getAccessToken: jest.fn(),
  handleJson: jest.fn(),
}));

const fetchWithAuthMock = fetchWithAuth as jest.Mock;
const getAccessTokenMock = getAccessToken as jest.Mock;
const handleJsonMock = handleJson as jest.Mock;

describe('unit/api - API client URL, method, headers and payload', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fetchWithAuthMock.mockResolvedValue({ ok: true });
    handleJsonMock.mockResolvedValue({ ok: true });
  });

  it('TC_API_USER_001 - getUsers builds query from filters and parses response', async () => {
    await UserApi.getUsers({
      page: 2,
      limit: 5,
      search: 'nguyen',
      role: Role.READER,
      status: UserStatus.ACTIVE,
      sortBy: 'email',
      sortOrder: 'asc',
    });

    expect(fetchWithAuthMock).toHaveBeenCalledWith(
      '/api/users?page=2&limit=5&search=nguyen&role=READER&status=ACTIVE&sortBy=email&sortOrder=asc'
    );
    expect(handleJsonMock).toHaveBeenCalledWith({ ok: true });
  });

  it('TC_API_USER_002 - createUser sends POST JSON and bearer token', async () => {
    getAccessTokenMock.mockReturnValue('token-1');

    await UserApi.createUser({
      fullName: 'Nguyen Van A',
      email: 'a@example.com',
      password: 'secret123',
      phoneNumber: '0900000000',
      address: 'Ha Noi',
      role: Role.READER,
    });

    expect(fetchWithAuthMock).toHaveBeenCalledWith('/api/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-1',
      },
      body: JSON.stringify({
        fullName: 'Nguyen Van A',
        email: 'a@example.com',
        password: 'secret123',
        phoneNumber: '0900000000',
        address: 'Ha Noi',
        role: Role.READER,
      }),
    });
  });

  it('TC_API_POLICY_001 - getPolicies keeps boolean filters in query string', async () => {
    await PolicyApi.getPolicies({
      page: 1,
      limit: 10,
      search: 'late',
      sortBy: 'amount',
      sortOrder: 'desc',
      isDeleted: false,
    });

    expect(fetchWithAuthMock).toHaveBeenCalledWith(
      '/api/policies?page=1&limit=10&search=late&sortBy=amount&sortOrder=desc&isDeleted=false'
    );
  });

  it('TC_API_REVIEW_001 - createReview sends authenticated POST payload', async () => {
    getAccessTokenMock.mockReturnValue('review-token');

    await ReviewApi.createReview({
      userId: 1,
      bookId: 10,
      rating: 5,
      reviewText: 'Good book',
    });

    expect(fetchWithAuthMock).toHaveBeenCalledWith('/api/reviews', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer review-token',
      },
      body: JSON.stringify({
        userId: 1,
        bookId: 10,
        rating: 5,
        reviewText: 'Good book',
      }),
    });
  });

  it('TC_API_PAYMENT_001 - getMyPayments calls current-user payment endpoint', async () => {
    await PaymentApi.getMyPayments({
      page: 2,
      limit: 5,
      search: 'DAMAGED',
      sortBy: 'amount',
      sortOrder: 'desc',
      isPaid: false,
    });

    expect(fetchWithAuthMock).toHaveBeenCalledWith(
      '/api/payments/my?page=2&limit=5&search=DAMAGED&sortBy=amount&sortOrder=desc&isPaid=false'
    );
  });

  it('TC_API_PAYMENT_002 - capturePayPalPayment sends orderId as JSON body', async () => {
    await PaymentApi.capturePayPalPayment(9, 'ORDER-1');

    expect(fetchWithAuthMock).toHaveBeenCalledWith('/api/payments/9/paypal/capture', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ orderId: 'ORDER-1' }),
    });
  });
});
