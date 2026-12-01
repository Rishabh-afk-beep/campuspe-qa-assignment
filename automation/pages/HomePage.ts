import { Page, Locator, expect } from '@playwright/test';

export class HomePage {
  readonly page: Page;
  readonly signInBtn: Locator;
  readonly signUpBtn: Locator;
  readonly navColleges: Locator;
  readonly navEmployers: Locator;
  readonly navJobs: Locator;
  readonly exploreJobsBtn: Locator;
  readonly joinWaitlistBtns: Locator;
  readonly jdTextarea: Locator;
  readonly findCandidatesBtn: Locator;

  constructor(page: Page) {
    this.page = page;
    // Header buttons appear twice (desktop + mobile menu) — always take the visible one.
    this.signInBtn = page.getByRole('button', { name: 'Sign In', exact: true }).locator('visible=true').first();
    this.signUpBtn = page.getByRole('button', { name: 'Sign Up', exact: true }).locator('visible=true').first();
    this.navColleges = page.getByRole('button', { name: 'Colleges', exact: true }).locator('visible=true').first();
    this.navEmployers = page.getByRole('button', { name: 'Employers', exact: true }).locator('visible=true').first();
    this.navJobs = page.getByRole('button', { name: 'Jobs', exact: true }).locator('visible=true').first();
    this.exploreJobsBtn = page.getByRole('button', { name: /Explore Jobs/ });
    this.joinWaitlistBtns = page.getByRole('button', { name: /Join Waitlist/ });
    // The JD matcher lives inside an aria-hidden="true" slide (BUG-014), so role/label-based
    // locators cannot see it. CSS locators are used deliberately here.
    this.jdTextarea = page.locator('textarea[aria-label="Job description"]');
    this.findCandidatesBtn = page.locator('button', { hasText: 'Find Candidates Now' });
  }

  /** The JD matcher is the 2nd slide of a carousel; activate it so it is on-screen and not aria-hidden. */
  async activateJdSlide() {
    const ctl = this.page.getByRole('button', { name: 'Show find candidates' });
    await ctl.scrollIntoViewIfNeeded();
    await ctl.click();
    await expect(this.jdTextarea).toBeInViewport();
  }

  async goto() {
    await this.page.goto('/', { waitUntil: 'networkidle' });
    await expect(this.page).toHaveTitle(/CampusPe/);
  }

  /** Mobile layouts hide the header buttons behind a menu toggle. */
  async openMenuIfCollapsed() {
    if (await this.signInBtn.isVisible().catch(() => false)) return;
    const toggle = this.page.getByRole('button', { name: /menu/i }).first();
    if (await toggle.isVisible().catch(() => false)) await toggle.click();
  }

  async openSignIn() {
    await this.openMenuIfCollapsed();
    await this.signInBtn.click();
  }

  async openSignUp() {
    await this.openMenuIfCollapsed();
    await this.signUpBtn.click();
  }

  /** Reads all "NNN+ label" marketing stats on the page. */
  async statClaims(): Promise<string> {
    return this.page.locator('body').innerText();
  }
}
