import { Page, Locator, Response } from '@playwright/test';

export class JobsPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly countText: Locator;
  readonly askBox: Locator;
  readonly location: Locator;
  readonly uploadResumeBtn: Locator;
  readonly viewDetails: Locator;
  readonly jobCards: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Job Search' });
    this.countText = page.getByText(/[\d,]+ (available jobs|jobs? match)/).first();
    this.askBox = page.getByLabel('Ask CampusPe anything');
    this.location = page.getByLabel('Location');
    this.uploadResumeBtn = page.getByRole('button', { name: /Upload Resume/ }).first();
    this.viewDetails = page.getByRole('button', { name: 'View Details' });
    this.jobCards = page.locator('h3');
  }

  /** Navigates and waits for the live jobs API call; returns it so callers can assert on it. */
  async goto(): Promise<Response> {
    const resp = this.page.waitForResponse(r => r.url().includes('/api/jobs/live?') && r.request().method() === 'GET');
    await this.page.goto('/jobs', { waitUntil: 'domcontentloaded' });
    return resp;
  }

  async count(): Promise<number> {
    const t = await this.countText.innerText();
    return Number(t.replace(/[^\d]/g, ''));
  }

  async filterType(type: 'Full-Time' | 'Part-Time' | 'Internship' | 'Freelance' | 'Gig/Flexible' | 'All Types') {
    const resp = this.page.waitForResponse(r => r.url().includes('/api/jobs/live?') && r.request().method() === 'GET');
    await this.page.getByRole('button', { name: type, exact: true }).click();
    return resp;
  }

  async ask(query: string) {
    const resp = this.page.waitForResponse(r => r.url().includes('/api/jobs/live?') && r.url().includes('similar='), { timeout: 30_000 });
    await this.askBox.fill(query);
    await this.askBox.press('Enter');
    return resp;
  }
}
