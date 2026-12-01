# CampusPe — Playwright Automation Suite

End-to-end, API, accessibility, security-header and responsive tests for the CampusPe pre-production environment
(`https://preprod-5927.campuspe.com`). Written in **TypeScript** with **Playwright** using the **Page Object Model**.

## 1. Setup

Requirements: Node.js 18+ (tested on Node 22.17), Windows / macOS / Linux with a desktop session.

```bash
cd automation
npm install
npx playwright install chromium firefox webkit
cp .env.example .env        # optional: add a synthetic test account
```

`.env` (never commit it — it is git-ignored):

```
CP_EMAIL=your-synthetic-test-account@example.com
CP_PASSWORD=YourTestPassword
# RUN_AI=1     # opt-in: resume-upload tests (each upload creates a lead record in preprod)
```

## 2. Run

| Command | What it does |
|---|---|
| `npm test` | Full suite on Chromium + `@cross` subset on Firefox, WebKit, Pixel 7, iPhone 14 |
| `npm run test:chromium` | Full suite, Chromium only |
| `npm run test:cross` | `@cross` subset on all 5 projects |
| `npm run test:ai` | Includes opt-in AI resume tests (`RUN_AI=1`) |
| `npm run report` | Opens the HTML report (`reports/html`) |
| `npm run verify` | Prints a per-test outcome table, incl. *why* each known-bug test failed |

### Why the browser is visible (headed mode)
The preprod API rejects headless browsers with `403 "Automated access to CampusPe is not allowed"`.
The suite **does not** spoof user agents or use stealth plugins — it simply runs a normal, visible browser.
Run `HEADLESS=1 npx playwright test tests/01-smoke.spec.ts` to reproduce the block.

### Rate limit
The API enforces `RateLimit-Policy: 50 requests / 15 min`. The suite therefore runs with 1 worker, runs the full
suite only on Chromium and a tagged `@cross` subset elsewhere. If a test hits HTTP 429 it is reported as
**skipped with reason** (never as a false pass or a product failure). Wait 15 minutes between full runs.

## 3. Structure

```
automation/
├── playwright.config.ts        projects, reporters (list, html, json, junit), headed mode
├── pages/                      Page Objects: HomePage, AuthModal (SignIn/SignUp), JobsPage
├── utils/fixtures.ts           custom fixtures, in-browser API helper (apiFetch), console-error capture
├── tests/
│   ├── 01-smoke.spec.ts        page health, JS errors, Navigation Timing
│   ├── 02-navigation.spec.ts   routing, deep links, 404 handling
│   ├── 03-signin.spec.ts       sign-in validation, 401 handling, session & cookie checks
│   ├── 04-signup-validation.spec.ts   data-driven boundary/negative registration cases (never submitted)
│   ├── 05-jobs-search.spec.ts  filters, job details, AI query parsing, guest Auto Apply guard
│   ├── 06-api.spec.ts          contract, boundaries, validation, error handling, consistency
│   ├── 07-security-a11y-responsive.spec.ts  headers, axe-core WCAG 2.1 AA, keyboard, 360–1440 px
│   └── 08-content-ux-ai.spec.ts  content consistency, footer, JD matcher, AI resume matching
├── test-data/make-resumes.mjs  generates SYNTHETIC resumes (fictional people, example.com)
└── scripts/                    verify-results (outcome table, merges re-runs), capture-evidence (annotated screenshots)
```

## 4. Known-bug tests (`test.fail()`)
Tests that reproduce a logged defect are annotated with the bug ID and marked `test.fail()`. They are reported as
"expected failures", so the suite stays green while the defect exists — and turns **red ("unexpected pass")**
as soon as the defect is fixed, prompting re-test and removal of the marker.
`npm run verify` prints the failure reason of each one so we can confirm it failed on the defect's assertion and
not on an unrelated timeout.

## 5. Safety rules followed
* Preprod only; synthetic data only (`*@example.com`, fictional resumes labelled "SYNTHETIC TEST DATA").
* No registrations submitted by the suite, no job applications, no waitlist submissions.
* Exactly one deliberate failed login per run (wrong-credential test).
* No load, fuzzing or intrusive scanning; one worker; API checks are read-only GETs plus one invalid login POST.
