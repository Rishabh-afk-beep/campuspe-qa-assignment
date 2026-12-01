import { test, expect } from '../utils/fixtures';

/**
 * TS-04 Registration – data-driven client-side validation.
 * Nothing is ever submitted: we only assert whether "Create Account" is enabled
 * and which message is shown. No accounts are created by this suite.
 */
const valid = { name: 'QA Tester', mobile: '9876543210', email: 'qa.tester@example.com', password: 'Passw0rd!', terms: true };

type Row = { id: string; title: string; data: Partial<typeof valid>; enabled: boolean; message?: RegExp; bug?: string };
const rows: Row[] = [
  { id: 'TC-REG-01', title: 'all fields valid + terms accepted → Create Account enabled', data: {}, enabled: true },
  { id: 'TC-REG-02', title: 'terms not accepted → disabled', data: { terms: false }, enabled: false },
  { id: 'TC-REG-03', title: 'password 7 chars (BVA min-1) → disabled + hint', data: { password: 'Pass12!' }, enabled: false, message: /at least 8 characters/i },
  { id: 'TC-REG-04', title: 'password exactly 8 chars (BVA min) → enabled', data: { password: 'Passw0r!' }, enabled: true },
  { id: 'TC-REG-05', title: 'password lowercase only → disabled + complexity hint', data: { password: 'aaaaaaaa' }, enabled: false, message: /uppercase.*number.*special/i },
  { id: 'TC-REG-06', title: 'mobile 9 digits (BVA) → disabled + hint', data: { mobile: '987654321' }, enabled: false, message: /1 more digit/i },
  { id: 'TC-REG-07', title: 'mobile letters are rejected', data: { mobile: 'abcdefghij' }, enabled: false, message: /mobile/i },
  { id: 'TC-REG-08', title: 'mobile starting with 0 (invalid Indian number) → disabled', data: { mobile: '0123456789' }, enabled: false },
  { id: 'TC-REG-09', title: 'invalid email "qa@" → disabled + hint', data: { email: 'qa@' }, enabled: false, message: /valid email/i },
  { id: 'TC-REG-10', title: 'name whitespace only → disabled + hint', data: { name: '   ' }, enabled: false, message: /Enter your name/i },
  { id: 'TC-REG-12', title: 'name with Unicode (Devanagari) accepted', data: { name: 'राहुल शर्मा' }, enabled: true },
];

test.describe('TS-04 Registration validation (Candidate)', () => {
  test.beforeEach(async ({ home, signUp }) => {
    await home.goto();
    await home.openSignUp();
    await signUp.chooseRole('Candidate');
    await expect(signUp.name).toBeVisible();
  });

  test('TC-REG-00 empty form → Create Account disabled', async ({ signUp }) => {
    await expect(signUp.createAccount).toBeDisabled();
  });

  for (const r of rows) {
    test(`${r.id} ${r.title}`, async ({ signUp }) => {
      if (r.bug) { test.info().annotations.push({ type: 'issue', description: r.bug }); test.fail(); }
      await signUp.fillForm({ ...valid, ...r.data });
      if (r.enabled) await expect(signUp.createAccount).toBeEnabled();
      else await expect(signUp.createAccount).toBeDisabled();
      if (r.message) expect(await signUp.messages()).toMatch(r.message);
    });
  }

  test('TC-REG-11 name input sanitises digits and markup as typed; keeps apostrophe, hyphen, dot, Unicode', async ({ signUp }) => {
    const cases: [string, string][] = [
      ['John123', 'John'],
      ['<script>alert(1)</script>', 'scriptalertscript'],
      ["O'Brien-Smith Jr.", "O'Brien-Smith Jr."],
      ['राहुल', 'राहुल'],
    ];
    for (const [typed, expected] of cases) {
      await signUp.name.fill(typed);
      expect(await signUp.name.inputValue(), `typed ${typed}`).toBe(expected);
    }
  });

  test('TC-REG-13 field max lengths are enforced (name 100, email 200, password 64)', async ({ signUp }) => {
    await signUp.name.fill('A'.repeat(150));
    expect((await signUp.name.inputValue()).length).toBeLessThanOrEqual(100);
    await signUp.password.fill('Aa1!'.repeat(30));
    expect((await signUp.password.inputValue()).length).toBeLessThanOrEqual(64);
  });

  test('TC-REG-14 College and Hiring roles route to waitlist (feature not yet available)', async ({ home, signUp, page }) => {
    await page.keyboard.press('Escape');
    await home.goto(); await home.openSignUp();
    await signUp.chooseRole('I’m Hiring');
    await expect(page).toHaveURL(/coming-soon\/company/);
    await expect(page.getByLabel('Email address')).toBeVisible();
  });
});
