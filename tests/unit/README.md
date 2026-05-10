# Unit Test Scope

Bo test moi duoc sap xep theo tang:

- `api/`: test client API trong `src/api`, kiem tra URL, method, headers, body va cach goi `handleJson`.
- `routes/`: test route handler trong `src/app/api`, mock Prisma/middleware/service ngoai.
- `services/`: test business logic trong `src/services`.
- `validators/`: test pure validator trong `src/lib/validators`.

## Rollback va check data

Unit test khong dung database that. Prisma duoc mock hoan toan, nen khong co du lieu that de rollback.
Moi testcase reset mock bang `jest.clearAllMocks()`/`mockReset()`; cac testcase loi dung `expectNoDbMutation`
hoac `expectMockRollback` de chung minh khong co lenh ghi DB (`create`, `update`, `updateMany`, `delete`,
`deleteMany`, `upsert`) duoc goi.

## Danh gia ket qua

Ket qua dat khi:

- Tat ca testcase pass.
- Case thanh cong kiem tra output va lenh DB/API duoc goi dung data.
- Case that bai kiem tra message loi/status va khong ghi DB.
- Coverage duoc tao bang `npm run test:coverage`.

## Do phu

Do phu tap trung vao cac nhom system-test lien quan: quan ly nguoi dung, chinh sach, danh gia sach va vi pham/thanh toan.
Bao cao coverage can doc cac chi so statements/branches/functions/lines trong terminal hoac `coverage/lcov-report/index.html`.
