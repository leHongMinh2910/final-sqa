type PrismaModelMock = Record<string, jest.Mock>;

export function resetUnitMocks(...models: PrismaModelMock[]) {
  jest.clearAllMocks();
  models.forEach(model => {
    Object.values(model).forEach(fn => {
      if (jest.isMockFunction(fn)) {
        fn.mockReset();
      }
    });
  });
}

export function expectNoDbMutation(...mutations: jest.Mock[]) {
  mutations.forEach(mutation => {
    expect(mutation).not.toHaveBeenCalled();
  });
}

export function expectMockRollback(...models: PrismaModelMock[]) {
  models.forEach(model => {
    Object.entries(model).forEach(([name, fn]) => {
      if (/(create|update|updateMany|delete|deleteMany|upsert)$/i.test(name)) {
        expect(fn).not.toHaveBeenCalled();
      }
    });
  });
}
