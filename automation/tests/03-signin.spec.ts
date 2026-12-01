import { test, expect, apiFetch, creds } from '../utils/fixtures';

test.describe('TS-03 Sign-in & session', () => {
  test.beforeEach(async ({ home }) => { await home.goto(); await home.openSignIn(); });

  test('TC-AUTH-01 Sign In button disabled while fields are empty @cross', async ({ signIn }) => {
    await expect(signIn.email).toBeVisible();
    await expect(signIn.submit).toBeDisabled();
  });

  test('TC-AUTH-02 invalid email format keeps Sign In disabled (client validation)', async ({ signIn }) => {
    await signIn.fill('not-an-email', 'whatever1');
    await expect(signIn.submit).toBeDisabled();
  });

  test('TC-AUTH-03 wrong credentials → 401 and generic error (no account enumeration)', async ({ signIn, page }) => {
    await signIn.fill('qa.nonexistent.user.9x7@example.com', 'WrongPass@123');
    const resp = await signIn.submitAndCapture();
    expect(resp, 'login request sent').not.toBeNull();
    // The API enforces a rate limit (RateLimit-Policy "50-in-15min"). If the window is exhausted by
    // earlier runs we cannot evaluate this case — report it as skipped rather than a false failure.
    test.skip(resp!.status() === 429, 'Rate limited (429) — re-run after the 15-minute window');
    expect(resp!.status()).toBe(401);
    const body = await resp!.json();
    expect(body.error.code).toBe('INVALID_CREDENTIALS');
    expect(body.error.message).toBe('Email or password is incorrect.');
    await expect(page.getByText('Email or password is incorrect.')).toBeVisible();
    // Still logged out
    const me = await apiFetch(page, 'auth/me');
    expect(me.json.data.user).toBeNull();
  });

  test('TC-AUTH-04 password field is masked and the eye toggle reveals it', async ({ signIn, page }) => {
    await signIn.password.fill('Secret@123');
    await expect(signIn.password).toHaveAttribute('type', 'password');
    await page.locator('button[aria-label*="assword" i]:visible').first().click();
    await expect(page.locator('input[aria-label="Password"]:visible, input[placeholder="Enter your password"]:visible').first()).toHaveAttribute('type', 'text');
  });

  test('TC-AUTH-05 "Remember me" should be opt-in (unchecked by default)', async ({ signIn }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-006: Remember me pre-checked' });
    test.fail();
    await expect(signIn.rememberMe).not.toBeChecked();
  });

  test('TC-AUTH-06 forgot-password view asks for email and offers "Send Code"', async ({ signIn, page }) => {
    await signIn.forgotPassword.click();
    await expect(page.locator('input[type=email]:visible')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send Code' })).toBeVisible();
  });

  test('TC-AUTH-07 modal heading has no stray space before "!"', async ({ page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-007: "Welcome Back !" typo' });
    test.fail();
    await expect(page.getByText(/Welcome\s*Back/).first()).toHaveText(/Welcome Back!/);
  });
});

test.describe('TS-03b Authenticated session (needs CP_EMAIL / CP_PASSWORD in .env)', () => {
  test.skip(!creds.available, 'Blocked: no test account credentials configured in .env');

  test('TC-AUTH-10 valid login → session established, /auth/me returns the user', async ({ home, signIn, page }) => {
    await home.goto(); await home.openSignIn();
    await signIn.fill(creds.email, creds.password);
    const resp = await signIn.submitAndCapture();
    expect(resp!.status()).toBe(200);
    await expect(page.locator('input[type=password]:visible')).toHaveCount(0, { timeout: 15_000 });
    const me = await apiFetch(page, 'auth/me');
    expect(me.status).toBe(200);
    expect(me.json.data.user).not.toBeNull();
    expect(String(JSON.stringify(me.json.data.user))).toContain(creds.email.toLowerCase());
    // Sensitive fields must never be returned
    expect(JSON.stringify(me.json)).not.toMatch(/"password"|passwordHash|"hash"/i);
  });

  test('TC-AUTH-11 session persists across reload; session cookie is HttpOnly + Secure', async ({ home, signIn, page, context }) => {
    await home.goto(); await home.openSignIn();
    await signIn.fill(creds.email, creds.password);
    await signIn.submitAndCapture();
    await page.waitForTimeout(2000);
    await page.reload({ waitUntil: 'networkidle' });
    const me = await apiFetch(page, 'auth/me');
    expect(me.json.data.user).not.toBeNull();
    const session = (await context.cookies('https://api-preprod.campuspe.com')).find(c => c.name === 'campuspe_session');
    expect(session, 'session cookie exists (guards against a vacuous check)').toBeTruthy();
    expect(session!.httpOnly, 'HttpOnly').toBe(true);
    expect(session!.secure, 'Secure').toBe(true);
    test.info().annotations.push({ type: 'cookie', description: `campuspe_session HttpOnly=${session!.httpOnly} Secure=${session!.secure} SameSite=${session!.sameSite} expires=${new Date(session!.expires * 1000).toISOString().slice(0, 10)}` });
  });

  test('TC-AUTH-15 session token is not readable by JavaScript (localStorage/sessionStorage)', async ({ home, signIn, page, context }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-021: session token copied into localStorage (bypasses HttpOnly)' });
    test.fail();
    await home.goto(); await home.openSignIn();
    await signIn.fill(creds.email, creds.password);
    await signIn.submitAndCapture();
    await page.waitForTimeout(2000);
    const session = (await context.cookies('https://api-preprod.campuspe.com')).find(c => c.name === 'campuspe_session');
    expect(session, 'sanity: session cookie exists').toBeTruthy();
    // Compare inside the page; the token value itself is never logged.
    const exposedIn = await page.evaluate(v => {
      const hits: string[] = [];
      for (const [name, store] of [['localStorage', localStorage], ['sessionStorage', sessionStorage]] as const)
        for (let i = 0; i < store.length; i++) { const k = store.key(i)!; if ((store.getItem(k) || '').includes(v)) hits.push(`${name}.${k}`); }
      return hits;
    }, session!.value);
    test.info().annotations.push({ type: 'data', description: JSON.stringify(exposedIn) });
    expect(exposedIn, 'session token present in JS-readable storage').toEqual([]);
  });
});
