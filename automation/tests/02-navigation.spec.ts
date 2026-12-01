import { test, expect } from '../utils/fixtures';

test.describe('TS-02 Navigation & routing', () => {
  test('TC-NAV-01 header "Jobs" navigates to /jobs @cross', async ({ home, page }) => {
    await home.goto();
    await home.openMenuIfCollapsed();
    await home.navJobs.click();
    await expect(page).toHaveURL(/\/jobs\/?/);
    await expect(page.getByRole('heading', { name: 'Job Search' })).toBeVisible();
  });

  test('TC-NAV-02 "Explore Jobs" CTA navigates to the job feed', async ({ home, page }) => {
    await home.goto();
    await home.exploreJobsBtn.click();
    await expect(page).toHaveURL(/\/jobs\/?/);
  });

  test('TC-NAV-03 "Join Waitlist" (College) opens the coming-soon page in-app @cross', async ({ home, page }) => {
    await home.goto();
    await home.joinWaitlistBtns.first().click();
    await expect(page).toHaveURL(/\/coming-soon\/college/);
    await expect(page.getByLabel('Email address')).toBeVisible();
  });

  for (const route of ['/coming-soon/college', '/coming-soon/company']) {
    test(`TC-NAV-04 deep link / refresh of ${route} should render the page (not HTTP 404) @cross`, async ({ page }) => {
      test.info().annotations.push({ type: 'issue', description: 'BUG-001: client-side routes return HTTP 404 on direct load/refresh' });
      test.fail();
      const resp = await page.goto(route).catch(() => null);
      expect(resp?.status()).toBe(200);
    });
  }

  test('TC-NAV-05 refreshing the waitlist page after in-app navigation keeps the user on the page', async ({ home, page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-001' });
    test.fail();
    await home.goto();
    await home.joinWaitlistBtns.first().click();
    await expect(page).toHaveURL(/coming-soon\/college/);
    const resp = await page.reload().catch(() => null);
    expect(resp?.status()).toBe(200);
  });

  test('TC-NAV-06 unknown URL shows a branded 404 page with a way back home', async ({ page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-001 (no custom 404 page; browser default error shown)' });
    test.fail();
    const resp = await page.goto('/this-page-does-not-exist-qa').catch(() => null);
    expect(resp?.status()).toBe(404);
    await expect(page.getByRole('link', { name: /home/i })).toBeVisible();
  });

  test('TC-NAV-07 job detail SEO page opens from /explore and shows the job + apply link', async ({ page }) => {
    await page.goto('/explore', { waitUntil: 'networkidle' });
    const link = page.locator('a[href^="/job/"]').first();
    const title = (await link.innerText()).split('\n')[0].trim();
    await link.click();
    await expect(page).toHaveURL(/\/job\//);
    await expect(page).toHaveTitle(/CampusPe/);
    await expect(page.locator('body')).toContainText(title.slice(0, 20));
    await expect(page.getByText(/Apply on/).first()).toBeVisible();
  });
});
