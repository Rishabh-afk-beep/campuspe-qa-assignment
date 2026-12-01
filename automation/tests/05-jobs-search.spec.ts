import { test, expect, apiFetch } from '../utils/fixtures';

test.describe('TS-05 Job search, filters & AI assistant', () => {
  test('TC-JOB-01 Internship filter: API receives type=Internship and every returned job is an internship', async ({ jobs }) => {
    await jobs.goto();
    const resp = await jobs.filterType('Internship');
    expect(resp.url()).toContain('type=Internship');
    const body = await resp.json();
    expect(body.data.jobs.length).toBeGreaterThan(0);
    for (const j of body.data.jobs) expect(JSON.stringify(j.type ?? j.jobType ?? j)).toMatch(/intern/i);
    await expect(jobs.countText).toContainText(/jobs? match/);
  });

  test('TC-JOB-02 Full-Time filter returns only full-time jobs', async ({ jobs }) => {
    await jobs.goto();
    const resp = await jobs.filterType('Full-Time');
    const body = await resp.json();
    expect(body.data.jobs.length).toBeGreaterThan(0);
    for (const j of body.data.jobs) expect(String(j.type ?? j.jobType)).toMatch(/full/i);
  });

  test('TC-JOB-03 View Details opens the selected job and deep-links it in the URL', async ({ jobs, page }) => {
    const feed = await (await jobs.goto()).json();
    const first = feed.data.jobs[0];
    await jobs.viewDetails.first().click();
    await expect(page).toHaveURL(/[?&]job=/);
    expect(decodeURIComponent(page.url().replace(/\+/g, ' '))).toContain(first.id);
  });

  test('TC-JOB-04 AI query is parsed into structured filters', async ({ jobs }) => {
    await jobs.goto();
    const resp = await jobs.ask('React developer internships in Bangalore');
    const u = new URL(resp.url());
    expect(u.searchParams.get('prefType')).toBe('Internship');
    expect(u.searchParams.get('prefPlace')).toBe('Bengaluru');
    expect(u.searchParams.get('similar')).toMatch(/react/);
  });

  test('TC-JOB-05 filters applied by the AI query are visible in the filter bar', async ({ jobs, page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-003: AI-applied filters invisible in UI' });
    test.fail();
    await jobs.goto();
    await jobs.ask('React developer internships in Bangalore');
    await page.waitForTimeout(1500);
    // Expect either the Internship chip to be active or the location box to show Bengaluru
    const locationValue = await jobs.location.inputValue();
    expect(locationValue).toMatch(/Bengaluru|Bangalore/i);
  });

  test('TC-JOB-11 after reload, hidden AI query parameters are not silently applied to new filter clicks', async ({ jobs, page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-003 (part B): hidden AI filters persist after reload' });
    test.fail();
    await jobs.goto();
    await jobs.ask('React developer internships in Bangalore');
    // Reload. The app restores state without re-requesting the feed, so wait for network idle only.
    await page.goto('/jobs', { waitUntil: 'networkidle' });
    await expect(jobs.askBox).toHaveValue('');
    const respP = page.waitForResponse(r => r.url().includes('/api/jobs/live?') && r.url().includes('type=Internship'));
    await page.getByRole('button', { name: 'Internship', exact: true }).click();
    const resp = await respP;
    expect(resp.url(), 'sanity: Internship filter request sent').toContain('type=Internship');
    expect(resp.url(), 'no hidden AI params after reload').not.toMatch(/similar=|prefLocation=/);
  });

  test('TC-JOB-06 empty-result state offers a recovery action', async ({ jobs, page }) => {
    await jobs.goto();
    await jobs.ask('underwater basket weaving intern in Antarctica');
    await expect(page.getByText(/No jobs match|couldn.t find/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Clear filters/i }).first()).toBeVisible();
  });

  test('TC-JOB-07 job count shown in UI equals API total for the same filter', async ({ jobs }) => {
    const resp = await jobs.goto();
    const body = await resp.json();
    const total = body.data.total ?? body.data.count ?? body.data.pagination?.total;
    test.skip(total === undefined, 'API does not expose a total');
    expect(await jobs.count()).toBe(Number(total));
  });

  test('TC-JOB-08 internship count is consistent between /explore/internships and the Internship filter', async ({ page, jobs }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-010: /explore/internships shows 32 openings, Internship filter shows 35' });
    test.fail();
    await page.goto('/explore/internships', { waitUntil: 'networkidle' });
    const exploreCount = Number((await page.title()).match(/([\d,]+) openings/)![1].replace(/,/g, ''));
    await jobs.goto();
    await jobs.filterType('Internship');
    await expect(jobs.countText).toContainText(/match/);
    const feedCount = await jobs.count();
    test.info().annotations.push({ type: 'data', description: `explore=${exploreCount} feed=${feedCount}` });
    expect(feedCount).toBe(exploreCount);
  });

  test('TC-JOB-09 guest "Auto Apply" prompts sign-up and does not submit an application', async ({ jobs, page }) => {
    await jobs.goto();
    const applyCalls: string[] = [];
    page.on('request', r => { if (/apply/i.test(r.url()) && r.method() === 'POST' && !r.url().includes('/track')) applyCalls.push(r.url()); });
    await page.getByRole('button', { name: /Auto Apply/ }).first().click();
    await expect(page.getByText('Welcome to CampusPe')).toBeVisible();
    expect(applyCalls).toEqual([]);
    const me = await apiFetch(page, 'auth/me');
    expect(me.json.data.user).toBeNull();
  });
});
