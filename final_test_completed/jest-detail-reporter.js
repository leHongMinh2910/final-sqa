class DetailReporter {
  onRunComplete(_, results) {
    const green = text => `\x1b[32m${text}\x1b[0m`;
    const red = text => `\x1b[31m${text}\x1b[0m`;
    const yellow = text => `\x1b[33m${text}\x1b[0m`;
    const cyan = text => `\x1b[36m${text}\x1b[0m`;
    const dim = text => `\x1b[2m${text}\x1b[0m`;
    const bold = text => `\x1b[1m${text}\x1b[0m`;

    const relativePath = filePath =>
      filePath
        .replace(process.cwd(), '')
        .replace(/^[/\\]/, '')
        .replace(/\\/g, '/');

    const formatIcon = status => {
      if (status === 'passed') return green('✓');
      if (status === 'pending') return yellow('○ SKIP');
      if (status === 'todo') return yellow('TODO');
      return red('✕');
    };

    console.log('');
    console.log(cyan('FINAL TEST COMPLETED - DB REAL + ROLLBACK'));

    for (const suite of results.testResults) {
      const passed = suite.numFailingTests === 0;
      const status = passed ? green('PASS') : red('FAIL');
      console.log(`${status} ${bold(relativePath(suite.testFilePath))}`);

      let currentGroup = '';
      for (const test of suite.testResults) {
        const group = test.ancestorTitles.join(' | ');
        if (group && group !== currentGroup) {
          currentGroup = group;
          console.log(`  ${bold(group)}`);
        }

        const icon = formatIcon(test.status);
        const duration = typeof test.duration === 'number' ? dim(` (${test.duration} ms)`) : '';
        console.log(`    ${icon} ${dim(test.title)}${duration}`);
      }
    }

    console.log('');
  }
}

module.exports = DetailReporter;
