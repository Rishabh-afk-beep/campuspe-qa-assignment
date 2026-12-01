import { test, expect } from '../utils/fixtures';

/**
 * TS-01 Smoke: critical public pages load, render their key content,
 * and do not throw JavaScript errors. Also records Navigation Timing.
 */
const pages = [
  { id: 'TC-SMK-01', path: '/', title: /CampusPe — Jobs, internships and colleges in India/, marker: /Connect 10X Faster/ },
  { id: 'TC-SMK-02', path: '/jobs', title: /Jobs in India/, marker: /Job Search/ },
  { id: 'TC-SMK-03', path: '/explore', title: /Explore jobs/, marker: /Explore jobs in India/ },
  { id: 'TC-SMK-04', path: '/explore/internships', title: /Internships in India/, marker: /Internship/ },
  { id: 'TC-SMK-05', path: '/explore/full-time-jobs', title: /Full-time jobs/, marker: /Full-time/i },
];

for (const p of pages) {
  test(`${p.id} ${p.path} loads with HTTP 200, title and content @cross`, async ({ page, consoleErrors }) => {
    const resp = await page.goto(p.path, { waitUntil: 'networkidle' });
    expect(resp?.status(), 'document HTTP status').toBe(200);
    await expect(page).toHaveTitle(p.title);
    await expect(page.locator('body')).toContainText(p.marker);

    const nav = await page.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      return { ttfb: Math.round(n.responseStart), domContentLoaded: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) };
    });
    test.info().annotations.push({ type: 'perf', description: JSON.stringify(nav) });
    expect(nav.domContentLoaded, 'DOMContentLoaded under 5s').toBeLessThan(5000);

    const jsErrors = consoleErrors.filter(e => !/Failed to load resource/.test(e));
    expect(jsErrors, 'no uncaught JS errors').toEqual([]);
  });
}

test('TC-SMK-06 job feed API returns jobs and the UI renders them @cross', async ({ jobs, page }) => {
  const resp = await jobs.goto();
  expect(resp.status()).toBe(200);
  const body = await resp.json();
  expect(Array.isArray(body.data.jobs)).toBeTruthy();
  expect(body.data.jobs.length).toBeGreaterThan(0);
  await expect(jobs.heading).toBeVisible();
  await expect(page.getByText(body.data.jobs[0].title).first()).toBeVisible();
  expect(await jobs.count()).toBeGreaterThan(0);
});
