const baseConfig = require('./jest.config');

/** @type {import('jest').Config} **/
module.exports = {
  ...baseConfig,
  testMatch: ['**/final_test_completed/**/*.test.ts'],
  silent: true,
  moduleNameMapper: {
    '^@/lib/utils$': '<rootDir>/final_test_completed/_helpers/test-utils-index.ts',
    ...baseConfig.moduleNameMapper,
  },
  reporters: ['default', '<rootDir>/final_test_completed/jest-detail-reporter.js'],
};

