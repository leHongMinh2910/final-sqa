class DetailReporter {
  onRunComplete(_, results) {
    const green = text => `\x1b[32m${text}\x1b[0m`;
    const red = text => `\x1b[31m${text}\x1b[0m`;
    const yellow = text => `\x1b[33m${text}\x1b[0m`;
    const cyan = text => `\x1b[36m${text}\x1b[0m`;
    const dim = text => `\x1b[2m${text}\x1b[0m`;

    console.log('');
    console.log(cyan('FINAL TEST COMPLETED - DB REAL + ROLLBACK'));

    for (const suite of results.testResults) {
      const passed = suite.numFailingTests === 0;
      const status = passed ? green('PASS') : red('FAIL');
      console.log(`${status} ${suite.testFilePath}`);

      for (const test of suite.testResults) {
        let icon = red('✕');
        if (test.status === 'passed') icon = green('✓');
        if (test.status === 'pending') icon = yellow('○ SKIP');
        if (test.status === 'todo') icon = yellow('TODO');
        const group = test.ancestorTitles.length ? `${dim(test.ancestorTitles.join(' | '))} - ` : '';
        const duration = typeof test.duration === 'number' ? dim(` (${test.duration} ms)`) : '';
        console.log(`  ${icon} ${group}${test.title}${duration}`);
      }
    }

    console.log('');
  }
}

module.exports = DetailReporter;
