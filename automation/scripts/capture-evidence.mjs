// Captures focused, annotated screenshots for defects. Read-only: fills forms but never submits.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://preprod-5927.campuspe.com';
const OUT = path.resolve('../evidence');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: false });
let ctx, page;
const mark = async (locator) => locator.evaluateAll(els => els.forEach(e => { e.style.outline = '3px solid #e11d48'; e.style.outlineOffset = '2px'; }));
const shot = async (name, opts = {}) => { await page.screenshot({ path: path.join(OUT, name), ...opts }); console.log('saved', name); };
const ONLY = process.argv[2];   // optional: capture a single bug, e.g. node capture-evidence.mjs BUG-010
// Each bug gets a FRESH browser context so state from one step (e.g. an AI query) cannot leak into another's evidence.
const step = async (name, fn) => {
  if (ONLY && !name.startsWith(ONLY)) return;
  ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  page = await ctx.newPage();
  try { await fn(); } catch (e) { console.log('FAILED', name, e.message.split('\n')[0]); }
  await ctx.close();
};

// BUG-001 — direct load of an in-app route
await step('BUG-001', async () => {
  await page.goto(BASE + '/coming-soon/college').catch(() => {});
  await page.waitForTimeout(1000);
  await shot('BUG-001_direct_load_coming-soon_college_404.png');
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Join Waitlist/ }).first().click();
  await page.waitForURL(/coming-soon\/college/);
  await page.waitForTimeout(800);
  await shot('BUG-001_same_route_works_in_app.png');
});

// BUG-004 — contradictory statistics (hero vs matcher section vs /jobs)
await step('BUG-004', async () => {
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const stats = page.locator('text=/^(800\\+|130\\+|100\\+)$/');
  await mark(stats);
  await page.getByText('Safe & Trusted').scrollIntoViewIfNeeded();
  await shot('BUG-004a_hero_stats_100_jobs_800_students_130_colleges.png');
  await page.getByRole('button', { name: 'Show find candidates' }).scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Show find candidates' }).click();
  await page.waitForTimeout(1200);
  await mark(page.locator('text=/250,000\\+|500\\+ Verified Universities/'));
  await page.locator('textarea[aria-label="Job description"]').scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, -250);
  await page.waitForTimeout(600);
  await shot('BUG-004b_matcher_250000_profiles_500_universities.png');
  await page.goto(BASE + '/jobs', { waitUntil: 'networkidle' });
  await mark(page.getByText(/available jobs/).first());
  await shot('BUG-004c_jobs_page_live_count.png');
});

// BUG-003 — AI query applies hidden filters
await step('BUG-003', async () => {
  await page.goto(BASE + '/jobs', { waitUntil: 'networkidle' });
  const box = page.getByLabel('Ask CampusPe anything');
  await box.fill('React developer internships in Bangalore');
  await box.press('Enter');
  await page.waitForTimeout(5000);
  await mark(page.getByRole('button', { name: 'All Types', exact: true }));
  await mark(page.getByLabel('Location'));
  await mark(page.getByText(/jobs match your filters/).first());
  await page.evaluate(() => scrollTo(0, 0));
  await shot('BUG-003_ai_filters_hidden_all_types_empty_location_0_results.png');
});


// BUG-006 / BUG-007 — Remember me pre-checked, heading typo
await step('BUG-006-007', async () => {
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Sign In', exact: true }).first().click();
  await page.waitForTimeout(800);
  await mark(page.getByLabel('Remember me'));
  await mark(page.getByText(/Welcome\s*Back/).first());
  await shot('BUG-006_007_remember_me_prechecked_heading_typo.png');
  await page.keyboard.press('Escape');
});

// BUG-008 — Find Candidates Now -> mailto only
await step('BUG-008', async () => {
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Show find candidates' }).scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Show find candidates' }).click();
  await page.waitForTimeout(1200);
  const urls = [];
  page.on('request', r => urls.push(r.url()));
  await mark(page.locator('button', { hasText: 'Find Candidates Now' }));
  await page.locator('button', { hasText: 'Find Candidates Now' }).click();
  await page.waitForTimeout(3000);
  await shot('BUG-008_find_candidates_empty_jd_no_feedback.png');
  fs.writeFileSync(path.join(OUT, 'BUG-008_requests_after_click.txt'), urls.filter(u => !/sentry/.test(u)).join('\n') || '(none)');
});

// BUG-010 — internship counts differ
await step('BUG-010', async () => {
  await page.goto(BASE + '/explore/internships', { waitUntil: 'networkidle' });
  const title = await page.title();
  await page.evaluate(t => { const d = document.createElement('div'); d.textContent = 'document.title = ' + t; d.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#e11d48;color:#fff;font:600 16px sans-serif;padding:8px'; document.body.appendChild(d); }, title);
  await shot('BUG-010a_explore_internships_title_count.png');
  await page.goto(BASE + '/jobs', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Internship', exact: true }).click();
  await page.waitForTimeout(2500);
  await mark(page.getByText(/jobs match your filters/).first());
  await shot('BUG-010b_jobs_internship_filter_count.png');
});

// BUG-016 — footer placeholder links
await step('BUG-016', async () => {
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1500);
  await page.locator('a[href="#"]').evaluateAll(as => as.forEach(a => { a.style.outline = '2px solid #e11d48'; a.style.background = '#ffe4e6'; }));
  await shot('BUG-016_footer_placeholder_links.png');
});

// BUG-013 — contrast example (Sign Up button + Discover label)
await step('BUG-013', async () => {
  await page.goto(BASE + '/jobs', { waitUntil: 'networkidle' });
  await mark(page.getByRole('button', { name: 'Sign Up', exact: true }).first());
  await mark(page.locator('aside > p').first());
  await shot('BUG-013_low_contrast_examples.png', { clip: { x: 0, y: 0, width: 1440, height: 300 } });
});

await browser.close();
