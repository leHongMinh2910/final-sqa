# Final test completed

Bo test nay duoc tach lai tu `final_test` theo 2 nhom nghiep vu lon:

- `quan-ly-nguoi-dung-chinh-sach`: test route, service, validate cho nguoi dung va chinh sach.
- `danh-gia-vi-pham`: test route, service/utils, validate cho danh gia sach va quan ly vi pham/thanh toan.

Nguyen tac moi:

- Khong mock Prisma.
- Test route/service se doc DB that bang Prisma, tao du lieu test voi prefix `FINAL_TEST_COMPLETED`, sau do rollback bang `finally` hoac `afterEach`.
- Test validate thuan tuy khong ghi DB nen khong can rollback, tru truong hop validate nam trong route can auth/request.
- Moi testcase ghi ro ham dang test, duong dan file trong du an, va cac buoc: SELECT du lieu nen, goi ham/route, check DB, rollback.

Chay rieng bo nay:

```bash
npx jest --config jest.final.completed.config.js --runInBand
```
