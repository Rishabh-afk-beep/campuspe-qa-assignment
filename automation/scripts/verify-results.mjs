// Reads reports/results.json and prints a per-test outcome table.
// Crucially, for tests marked test.fail() (known bugs) it prints the failure reason so we can confirm
// each "expected failure" failed on the defect's assertion — not on a timeout or missing element.
//
// Optional: pass JSON reports of targeted re-runs (e.g. tests skipped by the API rate limit, or an
// infrastructure flake). Matching results (same project + title) are replaced and clearly labelled
// "(re-run)" in the output and in summary.json — nothing is silently overwritten.
//   node scripts/verify-results.mjs reports/rerun_ratelimited.json reports/rerun_nav01_firefox.json
import fs from 'node:fs';

function rowsFrom(report) {
  const rows = [];
  const walk = s => {
    for (const x of s.suites || []) walk(x);
    for (const sp of s.specs || []) for (const t of sp.tests) {
      const last = t.results[t.results.length - 1] || {};
      const issue = t.annotations.find(a => a.type === 'issue')?.description || '';
      const err = (last.error?.message || '').replace(/\u001b\[[0-9;]*m/g, '').split('\n').filter(Boolean).slice(0, 3).join(' / ');
      const skipReason = t.annotations.find(a => a.type === 'skip')?.description || '';
      let outcome;
      if (t.status === 'skipped') outcome = 'SKIPPED';
      else if (t.expectedStatus === 'failed' && last.status === 'failed') outcome = 'KNOWN-BUG (failed as expected)';
      else if (t.expectedStatus === 'failed' && last.status === 'passed') outcome = 'BUG-FIXED? (unexpected pass)';
      else if (last.status === 'passed') outcome = 'PASS';
      else outcome = 'FAIL';
      rows.push({ project: t.projectName, title: sp.title, outcome, issue, err, skipReason, ms: last.duration });
    }
  };
  for (const s of report.suites) walk(s);
  return rows;
}

const rows = rowsFrom(JSON.parse(fs.readFileSync(new URL('../reports/results.json', import.meta.url))));
for (const file of process.argv.slice(2)) {
  for (const re of rowsFrom(JSON.parse(fs.readFileSync(file)))) {
    const id = re.title.split(' ')[0];                       // e.g. TC-AUTH-11
    let i = rows.findIndex(r => r.project === re.project && r.title === re.title);
    let kind = 'same test re-run';
    if (i < 0) { i = rows.findIndex(r => r.project === re.project && r.title.split(' ')[0] === id); kind = 'test corrected after main run'; }
    if (i < 0) { rows.push({ ...re, rerun: 'new test added after main run' }); continue; }
    rows[i] = { ...re, rerun: `${kind}; first run: ${rows[i].outcome}${rows[i].skipReason ? ' — ' + rows[i].skipReason : rows[i].err ? ' — ' + rows[i].err.slice(0, 120) : ''}` };
  }
}

const by = o => rows.filter(x => x.outcome === o);
console.log(`TOTAL ${rows.length} | PASS ${by('PASS').length} | KNOWN-BUG ${by('KNOWN-BUG (failed as expected)').length} | FAIL ${by('FAIL').length} | SKIPPED ${by('SKIPPED').length} | UNEXPECTED-PASS ${by('BUG-FIXED? (unexpected pass)').length} | RE-RUN ${rows.filter(r => r.rerun).length}`);
for (const x of rows.filter(x => x.outcome !== 'PASS' || x.rerun)) {
  console.log(`\n[${x.project}] ${x.outcome}${x.rerun ? ' (re-run)' : ''} :: ${x.title}`);
  if (x.issue) console.log(`   issue : ${x.issue}`);
  if (x.err) console.log(`   reason: ${x.err.slice(0, 300)}`);
  if (x.skipReason) console.log(`   skip  : ${x.skipReason}`);
  if (x.rerun) console.log(`   note  : ${x.rerun}`);
}
fs.writeFileSync(new URL('../reports/summary.json', import.meta.url), JSON.stringify(rows, null, 2));
