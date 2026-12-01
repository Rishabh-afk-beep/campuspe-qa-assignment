import { test as base, expect, Page } from '@playwright/test';
import { HomePage } from '../pages/HomePage';
import { SignInModal, SignUpModal } from '../pages/AuthModal';
import { JobsPage } from '../pages/JobsPage';

export const API = process.env.API_URL || 'https://api-preprod.campuspe.com/api';

type Fixtures = {
  home: HomePage;
  signIn: SignInModal;
  signUp: SignUpModal;
  jobs: JobsPage;
  consoleErrors: string[];
};

export const test = base.extend<Fixtures>({
  home: async ({ page }, use) => use(new HomePage(page)),
  signIn: async ({ page }, use) => use(new SignInModal(page)),
  signUp: async ({ page }, use) => use(new SignUpModal(page)),
  jobs: async ({ page }, use) => use(new JobsPage(page)),
  consoleErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    await use(errors);
  },
});
export { expect };

/** Calls the API from inside the page (same browser session/cookies as the real UI). */
export async function apiFetch(page: Page, path: string, init: { method?: string; body?: unknown } = {}) {
  const res = await rawApiFetch(page, path, init);
  // The API enforces "50 requests / 15 min". A 429 says nothing about the feature under test,
  // so the test is reported as SKIPPED (with reason) instead of a false pass/fail.
  test.skip(res.status === 429, `Rate limited (429) on ${path} — re-run after the 15-minute window`);
  return res;
}

export async function rawApiFetch(page: Page, path: string, init: { method?: string; body?: unknown } = {}) {
  return page.evaluate(async ({ url, method, body }) => {
    const t0 = performance.now();
    const r = await fetch(url, {
      method: method || 'GET',
      credentials: 'include',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await r.text();
    let json: any = null;
    try { json = JSON.parse(text); } catch { /* non-JSON */ }
    return { status: r.status, ms: Math.round(performance.now() - t0), contentType: r.headers.get('content-type'), json, text: text.slice(0, 2000) };
  }, { url: `${API}/${path}`, method: init.method, body: init.body });
}

export const creds = {
  email: process.env.CP_EMAIL || '',
  password: process.env.CP_PASSWORD || '',
  get available() { return !!(this.email && this.password); },
};
