import { test, expect } from '../utils/fixtures';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';

test.describe('TS-07 Security headers (passive, non-intrusive)', () => {
  test('TC-SEC-01 document response carries baseline security headers', async ({ page }) => {
    const resp = await page.goto('/', { waitUntil: 'domcontentloaded' });
    const h = resp!.headers();
    const report = Object.fromEntries(['strict-transport-security', 'content-security-policy', 'x-frame-options', 'x-content-type-options', 'referrer-policy', 'permissions-policy', 'server', 'x-powered-by']
      .map(k => [k, h[k] ?? '(missing)']));
    test.info().annotations.push({ type: 'headers', description: JSON.stringify(report) });
    expect(page.url()).toMatch(/^https:/);
    expect.soft(h['strict-transport-security'], 'HSTS').toBeTruthy();
    expect.soft(h['x-content-type-options'], 'nosniff').toBe('nosniff');
    expect.soft(h['content-security-policy'] || h['x-frame-options'], 'clickjacking protection').toBeTruthy();
    expect.soft(h['x-powered-by'], 'no tech disclosure').toBeUndefined();
  });

  test('TC-SEC-02 API response headers (auth/me)', async ({ page }) => {
    const [resp] = await Promise.all([
      page.waitForResponse(r => r.url().endsWith('/api/auth/me')),
      page.goto('/', { waitUntil: 'domcontentloaded' }),
    ]);
    const h = await resp.allHeaders();
    test.info().annotations.push({ type: 'headers', description: JSON.stringify(h) });
    expect(h['x-powered-by'], 'no X-Powered-By').toBeUndefined();
    expect(h['access-control-allow-origin'], 'CORS is not wildcard with credentials').toBe('https://preprod-5927.campuspe.com');
    expect(h['ratelimit-policy'], 'rate limiting is enforced').toBeTruthy();
    expect(h['strict-transport-security']).toContain('max-age=');
  });

  test('TC-SEC-03 auth/me (user identity) response should not be cacheable', async ({ page }) => {
    test.info().annotations.push({ type: 'issue', description: 'BUG-012: no Cache-Control on /api/auth/me' });
    test.fail();
    const [resp] = await Promise.all([
      page.waitForResponse(r => r.url().endsWith('/api/auth/me')),
      page.goto('/', { waitUntil: 'domcontentloaded' }),
    ]);
    expect((await resp.allHeaders())['cache-control'] ?? '').toMatch(/no-store|private/);
  });
});

test.describe('TS-08 Accessibility (axe-core WCAG 2.1 A/AA)', () => {
  for (const path of ['/', '/jobs']) {
    test(`TC-A11Y-01 ${path} has no critical accessibility violations`, async ({ page }) => {
      await page.goto(path, { waitUntil: 'networkidle' });
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const summary = res.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help }));
      const name = `axe${path === '/' ? '_home' : path.replace(/\//g, '_')}_${test.info().project.name}.json`;
      fs.mkdirSync('reports/axe', { recursive: true });
      fs.writeFileSync(`reports/axe/${name}`, JSON.stringify(res.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, helpUrl: v.helpUrl, nodes: v.nodes.map(n => ({ target: n.target.join(' '), html: n.html.slice(0, 200), summary: n.failureSummary })) })), null, 2));
      await test.info().attach(name, { body: JSON.stringify(res.violations, null, 2), contentType: 'application/json' });
      test.info().annotations.push({ type: 'axe', description: JSON.stringify(summary) });
      expect(summary.filter(v => v.impact === 'critical')).toEqual([]);
    });
  }

  test('TC-A11Y-02 Sign In modal is keyboard operable and closes with Escape', async ({ home, page }) => {
    await home.goto();
    await home.openSignIn();
    await expect(page.locator('input[type=email]:visible')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('input[type=email]:visible')).toHaveCount(0);
  });
});

test.describe('TS-09 Responsive layout', () => {
  for (const width of [360, 768, 1024, 1440]) {
    test(`TC-RWD-01 no horizontal scroll at ${width}px on home and jobs @cross`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ['/', '/jobs']) {
        await page.goto(path, { waitUntil: 'networkidle' });
        const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
        expect(sw, `${path} @${width}`).toBeLessThanOrEqual(cw + 1);
        await page.screenshot({ path: test.info().outputPath(`${path === '/' ? 'home' : 'jobs'}_${width}.png`), fullPage: false });
      }
    });
  }
});
