import { test, expect, apiFetch } from '../utils/fixtures';

/**
 * TS-06 API tests. Requests are issued from inside the browser page (same session as the UI)
 * because the API blocks non-browser clients. Low volume, read-only (except one failed login).
 */
test.describe('TS-06 API contract & validation', () => {
  test.beforeEach(async ({ page }) => { await page.goto('/jobs', { waitUntil: 'networkidle' }); });

  test('TC-API-01 GET /auth/me as guest → 200 {data:{user:null}}', async ({ page }) => {
    const r = await apiFetch(page, 'auth/me');
    expect(r.status).toBe(200);
    expect(r.contentType).toContain('application/json');
    expect(r.json).toEqual({ data: { user: null } });
  });

  test('TC-API-02 GET /jobs/live contract: required fields and types on every job', async ({ page }) => {
    const r = await apiFetch(page, 'jobs/live?country=india&sort=recommended&limit=20&offset=0');
    expect(r.status).toBe(200);
    const jobs = r.json.data.jobs;
    expect(jobs.length).toBeGreaterThan(0);
    expect(jobs.length).toBeLessThanOrEqual(20);
    for (const j of jobs) {
      expect(typeof j.id).toBe('string');
      expect(typeof j.title).toBe('string');
      expect(j.title.trim().length).toBeGreaterThan(0);
      expect(typeof j.company).toBe('string');
      expect(typeof j.source).toBe('string');
    }
    const ids = jobs.map((j: any) => j.id);
    expect(new Set(ids).size, 'no duplicate ids in a page').toBe(ids.length);
    expect(r.ms, 'response time').toBeLessThan(3000);
  });

  test('TC-API-03 pagination: offset=0 and offset=20 pages do not overlap', async ({ page }) => {
    const a = await apiFetch(page, 'jobs/live?country=india&sort=newest&limit=20&offset=0');
    const b = await apiFetch(page, 'jobs/live?country=india&sort=newest&limit=20&offset=20');
    expect(a.status).toBe(200); expect(b.status).toBe(200);
    const idsA = new Set(a.json.data.jobs.map((j: any) => j.id));
    const overlap = b.json.data.jobs.filter((j: any) => idsA.has(j.id));
    expect(overlap).toEqual([]);
  });

  test('TC-API-04 limit boundaries: 1 and 60 accepted; 0 and 61 rejected with 400', async ({ page }) => {
    for (const [limit, status] of [[1, 200], [60, 200], [0, 400], [61, 400]] as const) {
      const r = await apiFetch(page, `jobs/live?country=india&sort=recommended&limit=${limit}&offset=0`);
      expect(r.status, `limit=${limit}`).toBe(status);
      if (status === 200) expect(r.json.data.jobs.length).toBeLessThanOrEqual(limit);
      else expect(r.json.error.code).toBe('VALIDATION_ERROR');
    }
  });

  test('TC-API-05 offset boundaries: 1000 accepted; -1 and 1001 rejected with 400', async ({ page }) => {
    for (const [offset, status] of [[1000, 200], [-1, 400], [1001, 400]] as const) {
      const r = await apiFetch(page, `jobs/live?country=india&sort=recommended&limit=5&offset=${offset}`);
      expect(r.status, `offset=${offset}`).toBe(status);
    }
  });

  test('TC-API-06 invalid enum / type values rejected with 400 (not 500)', async ({ page }) => {
    for (const q of [
      'jobs/live?country=atlantis&sort=recommended&limit=5&offset=0',
      'jobs/live?country=india&sort=DROP&limit=5&offset=0',
      'jobs/live?country=india&sort=recommended&limit=abc&offset=0',
    ]) {
      const r = await apiFetch(page, q);
      expect(r.status, q).toBe(400);
      expect(r.json.error.code).toBe('VALIDATION_ERROR');
    }
  });

  test('TC-API-07 validation error message is relevant to the jobs endpoint', async ({ page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-002: "Could not save LinkedIn setup" on jobs endpoint' });
    test.fail();
    const r = await apiFetch(page, 'jobs/live?country=india&sort=recommended&limit=0&offset=0');
    expect(r.json.error.message).not.toMatch(/LinkedIn/i);
  });

  test('TC-API-08 unknown job id → 404 NOT_FOUND; injection-like id handled the same way', async ({ page }) => {
    for (const id of ['does-not-exist-123', encodeURIComponent("' OR '1'='1"), encodeURIComponent('<script>alert(1)</script>')]) {
      const r = await apiFetch(page, `jobs/live/${id}`);
      expect(r.status, id).toBe(404);
      expect(r.json.error.code).toBe('NOT_FOUND');
      expect(r.text).not.toMatch(/stack|at .*\.js:\d+|SQL|syntax/i);
    }
  });

  test('TC-API-09 data consistency: job detail endpoint matches the feed entry', async ({ page }) => {
    const feed = await apiFetch(page, 'jobs/live?country=india&sort=recommended&limit=5&offset=0');
    const job = feed.json.data.jobs[0];
    const detail = await apiFetch(page, `jobs/live/${encodeURIComponent(job.id)}`);
    expect(detail.status).toBe(200);
    const d = detail.json.data.job;
    expect(d.id).toBe(job.id);
    expect(d.title).toBe(job.title);
    expect(d.company).toBe(job.company);
  });

  test('TC-API-10 country=india returns only India or remote jobs', async ({ page }) => {
    const r = await apiFetch(page, 'jobs/live?country=india&sort=newest&limit=60&offset=0');
    const offenders = r.json.data.jobs.filter((j: any) => j.india === false);
    test.info().annotations.push({ type: 'data', description: `${offenders.length} jobs with india=false` });
    expect(offenders.map((j: any) => `${j.title} @ ${j.location}`)).toEqual([]);
  });

  test('TC-API-11 POST /auth/login with missing fields → 400 validation (not 500)', async ({ page }) => {
    const r = await apiFetch(page, 'auth/login', { method: 'POST', body: {} });
    expect([400, 422]).toContain(r.status);
    expect(r.text).not.toMatch(/stack|at .*\.js:\d+/i);
  });
});
