class DetailReporter {
  onRunComplete(_, results) {
    const green = text => `\x1b[32m${text}\x1b[0m`;
    const red = text => `\x1b[31m${text}\x1b[0m`;

    for (const suite of results.testResults) {
      const status = suite.numFailingTests > 0 ? 'FAIL' : 'PASS';
      console.log(`${suite.numFailingTests > 0 ? red(status) : green(status)} ${suite.testFilePath}`);

      for (const test of suite.testResults) {
        const icon = test.status === 'passed' ? green('✓') : red('✕');
        const group = test.ancestorTitles.join(' | ');
        const duration = typeof test.duration === 'number' ? ` (${test.duration} ms)` : '';
        console.log(`  ${icon} ${group} - ${test.title}${duration}`);
      }
    }
  }
}

module.exports = DetailReporter;
