# Unit Test Matrix

## Cau truc

| Thu muc | Muc dich | File chinh |
|---|---|---|
| `api/` | Kiem tra client API tao dung URL, query string, method, headers, body va parse response | `user-policy-review-payment.api.test.ts` |
| `routes/` | Kiem tra route handler voi Prisma/middleware/service da mock | `policy-review-payment-user.route.test.ts` |
| `services/` | Kiem tra business logic va cac lenh ghi DB qua Prisma mock | `user.service.test.ts` |
| `validators/` | Kiem tra validate du lieu nhap, bien hop le/khong hop le | `user-policy.validator.test.ts` |

## Tom tat testcase

| Nhom | So case | Trong tam |
|---|---:|---|
| API client | 6 | URL/query, POST body, Authorization, PayPal capture |
| Route handler | 11 | CRUD policy, review/rating/statistics, payment filter, bulk delete user |
| Service | 8 | Tao/sua/xoa mem user, duplicate email, not found, filter/pagination |
| Validator | 25 | User create/update, policy amount/unit/name/id, bien FIXED/PER_DAY |
| Tong | 50 | Gom happy path, validation fail, permission fail, duplicate, rollback mock |

## Rollback va check DB/data

Unit test khong ket noi DB that. Vi vay tieu chi rollback duoc kiem bang mock:

- Truoc moi case: reset mock bang `resetUnitMocks(...)`.
- Case loi: expect cac mutation `create`, `update`, `updateMany` khong duoc goi.
- Case thanh cong: expect mutation duoc goi dung payload da sanitize/normalize.
- Case query: expect `where`, `skip`, `take`, `orderBy` dung voi input.

## Lenh chay

```bash
npm run test:unit
npm run test:unit:coverage
```

## Danh gia ket qua da chay

Lenh da chay:

```bash
npm run test:unit
npm run test:unit:coverage
```

Ket qua hien tai cua bo moi:

- `4 test suites passed`
- `50 tests passed`
- Tong coverage: `66.92% statements`, `48.26% branches`, `60% functions`, `67.95% lines`
- `src/lib/validators`: `86.36% statements`, `84.21% branches`, `100% functions`
- `src/services/user.service.ts`: `76.04% statements`, `49.27% branches`, `72.72% functions`
- `src/app/api/policies/route.ts`: `90.47% statements`
- `src/app/api/payments/route.ts`: `95.65% statements`
- `src/app/api/reviews/stats/[bookId]/route.ts`: `88.46% statements`

Minh chung coverage duoc ghi tai `coverage-unit/lcov-report/index.html`.
