import { conditionToPolicyId, getViolationPolicyMetadata, policyIdToCondition, policyToViolationPolicy } from '@/lib/utils/violation-utils';
import { Unit } from '@prisma/client';

const makePolicy = (id: string, name: string, amount: number, unit: Unit) => ({
  id,
  name,
  amount,
  unit,
  isDeleted: false,
  createdAt: new Date(),
  updatedAt: new Date(),
});

describe('Quan ly vi pham - service/utils - khong can DB rollback', () => {
  it('TC_VP_SERVICE_001 - policyToViolationPolicy chuyen dung cac policy vi pham', () => {
    // Ham test: policyToViolationPolicy()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    const cases = [
      {
        input: makePolicy('DAMAGED_BOOK', 'Damaged Book', 80, Unit.FIXED),
        expected: { id: 'DAMAGED_BOOK', name: 'Damaged Book', points: 2, penaltyPercent: 80 },
      },
      {
        input: makePolicy('LOST_BOOK', 'Lost Book', 100, Unit.FIXED),
        expected: { id: 'LOST_BOOK', name: 'Lost Book', points: 3, penaltyPercent: 100 },
      },
      {
        input: makePolicy('WORN_BOOK', 'Worn Book', 50, Unit.FIXED),
        expected: { id: 'WORN_BOOK', name: 'Worn Book', points: 1, penaltyPercent: 50 },
      },
      {
        input: makePolicy('LATE_RETURN', 'Late Return', 10000, Unit.PER_DAY),
        expected: { id: 'LATE_RETURN', name: 'Late Return', points: 1, penaltyPercent: 0 },
      },
    ];

    for (const item of cases) {
      expect(policyToViolationPolicy(item.input)).toEqual(item.expected);
    }
  });

  it('TC_VP_SERVICE_002 - policyToViolationPolicy tra ve null khi policy khong thuoc nhom vi pham', () => {
    // Ham test: policyToViolationPolicy()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    const result = policyToViolationPolicy(makePolicy('MEMBERSHIP_FEE', 'Membership Fee', 10000, Unit.PER_DAY));

    expect(result).toBeNull();
  });

  it('TC_VP_SERVICE_003 - map condition va policy id dung metadata vi pham', () => {
    // Ham test: conditionToPolicyId(), policyIdToCondition(), getViolationPolicyMetadata()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    expect(conditionToPolicyId('LOST')).toBe('LOST_BOOK');
    expect(policyIdToCondition('WORN_BOOK')).toBe('WORN');
    expect(getViolationPolicyMetadata('LOST_BOOK')).toEqual({ points: 3, penaltyPercent: 100 });
  });

  it('TC_VP_SERVICE_004 - map vi pham tra ve gia tri rong khi input khong hop le', () => {
    // Ham test: conditionToPolicyId(), policyIdToCondition(), getViolationPolicyMetadata()
    // Duong dan ham: src/lib/utils/violation-utils.ts
    expect(getViolationPolicyMetadata('MEMBERSHIP_FEE')).toBeNull();
    expect(conditionToPolicyId('NEW')).toBeNull();
    expect(policyIdToCondition('LATE_RETURN')).toBe('');
  });
});
