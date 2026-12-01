# CampusPe — Software Testing Internship Assignment

Manual and automated testing of the CampusPe pre-production environment
(`https://preprod-5927.campuspe.com`), carried out on 1–2 December 2026.

> **Release recommendation:** not ready for a public launch yet. It is fine for a limited beta once the
> 4 critical (P1) issues are fixed. Full reasoning: [`deliverables/06_QA_Summary.pdf`](deliverables/06_QA_Summary.pdf)

## Results at a glance

| | |
|---|---|
| Test cases | **102** written · 68 passed · 27 failed (bug found) · 7 blocked (with reasons) |
| Automation | **82** Playwright tests on Chromium + a 15-test subset on Firefox, WebKit, Pixel 7 and iPhone 14 → **142 runs** · 113 passed · 29 confirmed known bugs · 0 unexpected failures |
| Bugs reported | **22** — 3 High · 9 Medium · 10 Low, each with steps to reproduce and evidence |
| Also covered | API testing + Postman collection · accessibility (WCAG 2.1 AA) · performance · AI resume-matching accuracy · basic security · signed-in user area · Chrome extension discovery |

### Top issues found
| Bug | Severity | Summary |
|---|---|---|
| BUG-017 | High | AI resume matching gives the same unrelated job to very different profiles and misses relevant ones |
| BUG-022 | High | On phones there is no way to log out |
| BUG-001 | High | Refreshing or sharing a waitlist link shows a 404 error page |
| BUG-003 | Medium (P1) | AI search applies hidden filters that stay active after reload, so searches return 0 jobs |
| BUG-021 | Medium | The login token is also stored where any script on the page can read it |

## What's in this repository

| Assignment requirement | Where to find it |
|---|---|
| Test plan | [`deliverables/01_Test_Plan.pdf`](deliverables/01_Test_Plan.pdf) |
| Test cases and execution results | [`deliverables/02_Test_Cases.xlsx`](deliverables/02_Test_Cases.xlsx) |
| Bug reports with evidence | [`deliverables/03_Bug_Report.xlsx`](deliverables/03_Bug_Report.xlsx) + [`evidence/`](evidence/) |
| Automation scripts, setup and results | [`automation/`](automation/) — setup in [`automation/README.md`](automation/README.md), results in [`automation/reports/`](automation/reports/) |
| API testing report and Postman collection | [`deliverables/04_API_Test_Report.pdf`](deliverables/04_API_Test_Report.pdf) + [`api/`](api/) |
| UI/UX findings | [`deliverables/05_UIUX_Accessibility_AI_Findings.pdf`](deliverables/05_UIUX_Accessibility_AI_Findings.pdf) |
| Final QA summary (critical issues, limitations, recommendations) | [`deliverables/06_QA_Summary.pdf`](deliverables/06_QA_Summary.pdf) |
| AI usage disclosure | [`deliverables/07_AI_Usage_Disclosure.pdf`](deliverables/07_AI_Usage_Disclosure.pdf) |

```
├── deliverables/   the 7 documents above (PDF / Excel)
├── evidence/       screenshots, API captures and accessibility reports referenced by each bug
├── automation/     Playwright + TypeScript test suite
│   ├── pages/      Page Objects (Home, Sign-in/Sign-up, Jobs)
│   ├── tests/      8 test files: smoke, navigation, sign-in, sign-up, job search, API,
│   │               security/accessibility/responsive, content/UX/AI
│   ├── reports/    results of the final run (JSON, JUnit, readable summary)
│   └── test-data/  synthetic resumes used for the AI tests
└── api/            Postman collection
```

## Running the automation

Requires Node.js 18+ (tested on Node 22).

```bash
cd automation
npm install
npx playwright install chromium firefox webkit
cp .env.example .env      # optional: add a test account to run the signed-in tests
npm test                  # full suite on Chromium + cross-browser subset
npm run verify            # readable pass/fail table, including why each known bug failed
npm run report            # opens the HTML report
```

Two things to know before running it:
* **The browser window opens on screen.** The preprod API blocks headless (invisible) browsers, so the tests run in a
  normal visible browser. I did not try to get around this protection.
* **The API has a rate limit** (about 50 requests per 15 minutes, stricter on login). Wait about 15 minutes between
  full runs; a test that hits the limit is marked "skipped" with the reason, never as passed.

More detail: [`automation/README.md`](automation/README.md).

## How the testing was done
1. **Explored the product** (as a guest and with my own test account) and listed every page, feature and API call.
2. **Wrote a risk-based test plan**, then test cases using boundary values, negative inputs, edge cases and end-to-end flows.
3. **Tested manually and automated** the important flows with Playwright across 3 browser engines and 2 phone sizes.
4. **Confirmed every bug at least twice** and saved evidence. Tests for known bugs are marked `test.fail()`, and a script
   checks that each one failed for the right reason. This removed a few findings that turned out to be wrong.
5. **Wrote the reports**, with all numbers taken from the actual test results.

## Testing rules followed
* Tested only the pre-production site, using synthetic data (`@example.com` addresses and made-up resumes) and my own test account.
* No job applications, no payments, no Chrome extension install, no forms submitted on other people's behalf.
* No load testing, no security scanning, and no attempt to bypass the site's bot protection.
* Personal details in screenshots are blurred. A test session token that briefly appeared in report files was revoked and removed.

## AI usage
I used **Claude (Anthropic) through Claude Code** to help plan the testing, write and run the test scripts, and draft
the reports. I made the key decisions, created the test account myself and reviewed the findings.
Full details: [`deliverables/07_AI_Usage_Disclosure.pdf`](deliverables/07_AI_Usage_Disclosure.pdf).
