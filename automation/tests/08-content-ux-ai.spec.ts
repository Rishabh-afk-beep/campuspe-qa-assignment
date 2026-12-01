import { test, expect, apiFetch } from '../utils/fixtures';
import path from 'node:path';

test.describe('TS-10 Content consistency & UX', () => {
  test('TC-CNT-01 homepage statistics are consistent with each other and with live data', async ({ home, page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-004: contradictory platform statistics' });
    test.fail();
    await home.goto();
    for (let y = 0; y < 8000; y += 800) { await page.mouse.wheel(0, 800); await page.waitForTimeout(100); }
    const text = await page.locator('body').innerText();
    const claims = {
      jobsClaim: text.match(/(\d[\d,]*)\+\s*\n?\s*jobs & internships/)?.[1],
      studentsClaim: text.match(/(\d[\d,]*)\+\s*\n?\s*Students/)?.[1],
      profilesClaim: text.match(/(\d[\d,]*)\+ verified student profiles/)?.[1],
      collegesClaim: text.match(/(\d[\d,]*)\+\s*\n?\s*colleges/)?.[1],
      universitiesClaim: text.match(/(\d[\d,]*)\+ Verified Universities/)?.[1],
    };
    const feed = await apiFetch(page, 'jobs/live?country=india&sort=recommended&limit=1&offset=0');
    const liveJobs = feed.json.data.total;
    test.info().annotations.push({ type: 'data', description: JSON.stringify({ ...claims, liveJobs }) });
    const n = (s?: string) => Number((s || '0').replace(/,/g, ''));
    expect.soft(n(claims.studentsClaim), 'students claim vs verified profiles claim').toBe(n(claims.profilesClaim));
    expect.soft(n(claims.collegesClaim), 'colleges claim vs universities claim').toBe(n(claims.universitiesClaim));
    expect(liveJobs, 'jobs claim vs live feed').toBeLessThanOrEqual(n(claims.jobsClaim) * 2);
  });

  test('TC-CNT-02 job locations use consistent capitalisation', async ({ page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-009: lowercase city names e.g. "bengaluru, India"' });
    test.fail();
    await page.goto('/jobs', { waitUntil: 'networkidle' });
    const r = await apiFetch(page, 'jobs/live?country=india&sort=recommended&limit=60&offset=0');
    const bad = r.json.data.jobs.map((j: any) => j.location as string).filter((l: string) => l && /^[a-z]/.test(l));
    test.info().annotations.push({ type: 'data', description: JSON.stringify(bad.slice(0, 10)) });
    expect(bad).toEqual([]);
  });

  test('TC-CNT-03 job titles / skills are clean (no timestamps, no double spaces)', async ({ page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-011: data-quality issues in ingested job titles' });
    test.fail();
    await page.goto('/jobs', { waitUntil: 'networkidle' });
    const r = await apiFetch(page, 'jobs/live?country=india&sort=newest&limit=60&offset=0&type=Internship');
    const titles: string[] = r.json.data.jobs.map((j: any) => j.title);
    const dirty = titles.filter(t => /\s{2,}|\d{1,2}\/\d{1,2}\/\d{4}\s+\d{1,2}:\d{2}/.test(t));
    test.info().annotations.push({ type: 'data', description: JSON.stringify(dirty) });
    expect(dirty).toEqual([]);
  });

  test('TC-UX-01 "Find Candidates Now" shows an in-app result/confirmation (UI promises "ranked shortlists instantly")', async ({ home, page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-008: CTA only opens a mailto: draft, no in-app feedback' });
    test.fail();
    await home.goto();
    await home.activateJdSlide();
    await home.jdTextarea.fill('Junior React developer, 0-1 years, JavaScript, React, HTML, CSS, Bangalore.');
    const navs: string[] = [];
    page.on('request', r => { if (!/sentry|auth\/me|track/.test(r.url())) navs.push(r.url()); });
    const urlBefore = page.url();
    await home.findCandidatesBtn.click();
    await page.waitForTimeout(4000);
    const mailto = navs.find(u => u.startsWith('mailto:'));
    const dialogVisible = await page.locator('[role=dialog]:visible').count() > 0;
    test.info().annotations.push({ type: 'data', description: JSON.stringify({ mailto: mailto?.slice(0, 120), urlChanged: page.url() !== urlBefore, dialogVisible }) });
    expect(mailto, 'sanity: current behaviour opens a mailto: draft').toBeTruthy();
    expect(page.url() !== urlBefore || dialogVisible, 'in-app feedback after click').toBeTruthy();
  });

  test('TC-UX-02 "Find Candidates Now" is disabled while the JD is empty', async ({ home }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-008' });
    test.fail();
    await home.goto();
    await home.activateJdSlide();
    await expect(home.jdTextarea).toHaveValue('');
    await expect(home.findCandidatesBtn).toBeDisabled();
  });

  test('TC-A11Y-03 aria-hidden regions contain no keyboard-focusable elements', async ({ home, page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-014: inactive carousel slide aria-hidden but its controls stay focusable' });
    test.fail();
    await home.goto();
    const offenders = await page.evaluate(() => {
      const focusable = 'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]';
      return [...document.querySelectorAll('[aria-hidden="true"]')].flatMap(h =>
        [...h.querySelectorAll(focusable)].filter(el => el.getAttribute('tabindex') !== '-1' && !el.closest('[inert]'))
          .map(el => `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 40)}" in .${String(h.className).slice(0, 30)}`));
    });
    test.info().annotations.push({ type: 'data', description: JSON.stringify(offenders.slice(0, 10)) });
    expect(offenders).toEqual([]);
  });

  test('TC-CNT-04 footer links lead somewhere (no "#" placeholders for policies/company pages)', async ({ home, page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-016: footer placeholder links incl. Grievance Redressal / Refund policy' });
    test.fail();
    await home.goto();
    const dead = await page.locator('footer a').evaluateAll(as => as
      .filter(a => (a.getAttribute('href') || '') === '#')
      .map(a => (a.textContent || '').trim()).filter(Boolean));
    test.info().annotations.push({ type: 'data', description: JSON.stringify(dead) });
    expect(dead).toEqual([]);
  });

  test('TC-CNT-05 sign-up "Privacy Policy" link opens a real page', async ({ home, signUp, page }) => {
    await home.goto();
    await home.openSignUp();
    await signUp.chooseRole('Candidate');
    const href = await page.locator('a:visible', { hasText: 'Privacy Policy' }).first().getAttribute('href');
    test.info().annotations.push({ type: 'data', description: String(href) });
    expect(href).toMatch(/^https?:\/\/[^#]+\/privacy/);
  });

  test('TC-CNT-06 sign-up "Terms of Service" is a link to the terms the user must agree to', async ({ home, signUp, page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-020: Terms of Service is plain text, not a link' });
    test.fail();
    await home.goto();
    await home.openSignUp();
    await signUp.chooseRole('Candidate');
    const tos = page.getByText('Terms of Service', { exact: true }).locator('visible=true').first();
    await expect(tos).toBeVisible();                                   // sanity: the text exists
    const isLink = await tos.evaluate(e => !!e.closest('a[href]') || e.getAttribute('role') === 'link');
    expect(isLink, 'Terms of Service is a link').toBe(true);
  });

  test('TC-UX-03 typed JD is not lost while the user is in the section (carousel must not auto-advance)', async ({ home, page }) => {
    await home.goto();
    await home.activateJdSlide();
    await home.jdTextarea.fill('Senior data engineer, Spark, Airflow');
    await page.waitForTimeout(12_000);
    await expect(home.jdTextarea).toBeVisible();
    await expect(home.jdTextarea).toHaveValue('Senior data engineer, Spark, Airflow');
  });
});

test.describe('TS-11 AI resume matching (opt-in: RUN_AI=1 — each upload creates a lead record)', () => {
  test.skip(process.env.RUN_AI !== '1', 'Set RUN_AI=1 to run resume-upload tests');

  test('TC-AI-01 synthetic React-fresher resume: skills extracted and matches are relevant', async ({ jobs, page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-017: irrelevant matches for React fresher' });
    test.fail();
    await jobs.goto();
    await jobs.uploadResumeBtn.click();
    const parse = page.waitForResponse(r => r.url().endsWith('/api/jobs/live/resume') && r.request().method() === 'POST', { timeout: 60_000 });
    const matched = page.waitForResponse(r => r.url().includes('resume=') && r.url().includes('/api/jobs/live?'), { timeout: 60_000 });
    await page.locator('input[type=file]').first().setInputFiles(path.resolve('test-data/resumes/frontend_react_fresher.pdf'));
    const p = await (await parse).json();
    const expected = ['react', 'typescript', 'javascript', 'html', 'css', 'tailwind', 'redux', 'git', 'jest'];
    const recall = expected.filter(s => p.data.skills.includes(s)).length / expected.length;
    test.info().annotations.push({ type: 'ai-parse', description: JSON.stringify(p.data) });
    expect(recall, 'skill extraction recall').toBeGreaterThanOrEqual(0.8);
    expect(p.data.years).toBe(0);

    const m = await (await matched).json();
    const titles: string[] = m.data.jobs.map((j: any) => j.title);
    test.info().annotations.push({ type: 'ai-matches', description: JSON.stringify(m.data.jobs.map((j: any) => [j.title, j.company, j.location])) });
    // Relevance: at least one returned job should be a software/front-end role
    expect.soft(titles.some(t => /software|front|ui|react|web|developer/i.test(t)), 'at least one engineering match').toBeTruthy();
  });

});

test('TC-AI-02 resume picker accepts only .pdf/.docx (no upload performed)', async ({ jobs, page }) => {
  await jobs.goto();
  await jobs.uploadResumeBtn.click();
  await expect(page.locator('input[type=file]').first()).toHaveAttribute('accept', /\.pdf.*\.docx/);
  await expect(page.getByText(/up to 25MB/)).toBeVisible();
});
