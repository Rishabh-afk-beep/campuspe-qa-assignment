import { Page, Locator } from '@playwright/test';

export class SignInModal {
  readonly page: Page;
  readonly email: Locator;
  readonly password: Locator;
  readonly rememberMe: Locator;
  readonly submit: Locator;
  readonly forgotPassword: Locator;
  readonly createAccountLink: Locator;
  readonly googleBtn: Locator;
  readonly error: Locator;

  constructor(page: Page) {
    this.page = page;
    this.email = page.locator('input[type=email]:visible');
    this.password = page.locator('input[type=password]:visible, input[aria-label="Password"]:visible').first();
    this.rememberMe = page.getByLabel('Remember me');
    this.submit = page.locator('button:visible', { hasText: /^Sign In/ }).last();
    this.forgotPassword = page.getByText('Forgot password?');
    this.createAccountLink = page.getByText('Create account', { exact: true });
    this.googleBtn = page.getByRole('button', { name: /Continue with Google/ });
    this.error = page.getByText(/incorrect|invalid|failed|try again/i).first();
  }

  async fill(email: string, password: string) {
    await this.email.fill(email);
    await this.password.fill(password);
  }

  /** Submits and returns the /api/auth/login response (or null if no request was made). */
  async submitAndCapture() {
    const resp = this.page
      .waitForResponse(r => r.url().includes('/api/auth/login') && r.request().method() === 'POST', { timeout: 15_000 })
      .catch(() => null);
    await this.submit.click();
    return resp;
  }
}

export class SignUpModal {
  readonly page: Page;
  readonly name: Locator;
  readonly mobile: Locator;
  readonly email: Locator;
  readonly password: Locator;
  readonly terms: Locator;
  readonly createAccount: Locator;
  readonly dialog: Locator;

  constructor(page: Page) {
    this.page = page;
    this.name = page.getByPlaceholder('Enter your name');
    this.mobile = page.getByPlaceholder('10-digit mobile number');
    this.email = page.getByPlaceholder('Enter your email');
    this.password = page.locator('input[type=password]:visible').first();
    this.terms = page.getByRole('checkbox').locator('visible=true').first();
    this.createAccount = page.getByRole('button', { name: 'Create Account' });
    this.dialog = page.locator('[role=dialog]').last();
  }

  async chooseRole(role: 'Candidate' | 'I Represent a College' | 'I’m Hiring') {
    await this.page.getByText(role, { exact: true }).click();
  }

  async fillForm(d: { name: string; mobile: string; email: string; password: string; terms: boolean }) {
    await this.name.fill(d.name);
    await this.mobile.fill(d.mobile);
    await this.email.fill(d.email);
    await this.password.fill(d.password);
    if (d.terms) await this.terms.check();
    else await this.terms.uncheck();
  }

  async messages(): Promise<string> {
    return (await this.dialog.innerText().catch(() => '')) || '';
  }
}
