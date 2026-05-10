import { conditionToPolicyId, getViolationPolicyMetadata, policyIdToCondition, policyToViolationPolicy } from '@/lib/utils/violation-utils';
import { Unit } from '@prisma/client';

describe('Quan ly vi pham - service/utils - khong can DB rollback', () => {
  it('TC_VP_SERVICE_001 - policyToViolationPolicy chuyen DAMAGED_BOOK thanh policy vi pham', () => {
    // Ham test: policyToViolationPolicy()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    const result = policyToViolationPolicy({
      id: 'DAMAGED_BOOK',
      name: 'Damaged Book',
      amount: 80,
      unit: Unit.FIXED,
      isDeleted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    expect(result).toEqual({ id: 'DAMAGED_BOOK', name: 'Damaged Book', points: 2, penaltyPercent: 80 });
  });

  it('TC_VP_SERVICE_002 - policyToViolationPolicy tra ve null khi policy khong thuoc nhom vi pham', () => {
    // Ham test: policyToViolationPolicy()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    const result = policyToViolationPolicy({
      id: 'MEMBERSHIP_FEE',
      name: 'Membership Fee',
      amount: 10000,
      unit: Unit.PER_DAY,
      isDeleted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    expect(result).toBeNull();
  });

  it('TC_VP_SERVICE_003 - map condition va policy id dung metadata vi pham', () => {
    // Ham test: conditionToPolicyId(), policyIdToCondition(), getViolationPolicyMetadata()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    expect(conditionToPolicyId('LOST')).toBe('LOST_BOOK');
    expect(policyIdToCondition('WORN_BOOK')).toBe('WORN');
    expect(getViolationPolicyMetadata('LOST_BOOK')).toEqual({ points: 3, penaltyPercent: 100 });
  });

  it('TC_VP_SERVICE_004 - policyToViolationPolicy chuyen LOST_BOOK thanh 3 diem va phat 100 phan tram', () => {
    // Ham test: policyToViolationPolicy()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    const result = policyToViolationPolicy({
      id: 'LOST_BOOK',
      name: 'Lost Book',
      amount: 100,
      unit: Unit.FIXED,
      isDeleted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    expect(result).toEqual({ id: 'LOST_BOOK', name: 'Lost Book', points: 3, penaltyPercent: 100 });
  });

  it('TC_VP_SERVICE_005 - policyToViolationPolicy chuyen WORN_BOOK thanh 1 diem va phat 50 phan tram', () => {
    // Ham test: policyToViolationPolicy()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    const result = policyToViolationPolicy({
      id: 'WORN_BOOK',
      name: 'Worn Book',
      amount: 50,
      unit: Unit.FIXED,
      isDeleted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    expect(result).toEqual({ id: 'WORN_BOOK', name: 'Worn Book', points: 1, penaltyPercent: 50 });
  });

  it('TC_VP_SERVICE_006 - policyToViolationPolicy dat penaltyPercent bang 0 khi policy PER_DAY', () => {
    // Ham test: policyToViolationPolicy()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    const result = policyToViolationPolicy({
      id: 'LATE_RETURN',
      name: 'Late Return',
      amount: 10000,
      unit: Unit.PER_DAY,
      isDeleted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    expect(result).toEqual({ id: 'LATE_RETURN', name: 'Late Return', points: 1, penaltyPercent: 0 });
  });

  it('TC_VP_SERVICE_007 - getViolationPolicyMetadata tra ve null khi policy id khong thuoc nhom vi pham', () => {
    // Ham test: getViolationPolicyMetadata()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    const result = getViolationPolicyMetadata('MEMBERSHIP_FEE');

    expect(result).toBeNull();
  });

  it('TC_VP_SERVICE_008 - conditionToPolicyId tra ve null khi condition khong hop le', () => {
    // Ham test: conditionToPolicyId()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    const result = conditionToPolicyId('NEW');

    expect(result).toBeNull();
  });

  it('TC_VP_SERVICE_009 - policyIdToCondition tra ve chuoi rong khi policy id khong co mapping', () => {
    // Ham test: policyIdToCondition()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    const result = policyIdToCondition('LATE_RETURN');

    expect(result).toBe('');
  });
});
