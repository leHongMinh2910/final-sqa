const baseConfig = require('./jest.config');

/** @type {import("jest").Config} **/
module.exports = {
  ...baseConfig,
  testMatch: ['**/final_test/**/*.test.ts'],
  reporters: ['default', '<rootDir>/final_test/jest-detail-reporter.js'],
};
