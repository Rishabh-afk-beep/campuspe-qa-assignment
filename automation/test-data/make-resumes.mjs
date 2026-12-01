// Generates SYNTHETIC resumes (fictional people, example.com emails) as PDFs for AI-matching tests.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve('test-data/resumes');
fs.mkdirSync(dir, { recursive: true });

const profiles = [
  {
    file: 'frontend_react_fresher.pdf',
    name: 'Aarav Test Candidate', email: 'aarav.qa@example.com', city: 'Bengaluru, Karnataka',
    summary: 'Final-year B.Tech Computer Science student seeking a Frontend Developer internship. Strong in React and TypeScript.',
    skills: ['React', 'TypeScript', 'JavaScript', 'HTML5', 'CSS3', 'Tailwind CSS', 'Redux', 'Git', 'REST APIs', 'Jest'],
    exp: ['Frontend Intern (synthetic) — built React dashboards with TypeScript and Tailwind, 3 months.'],
    edu: 'B.Tech Computer Science, 2027 (expected) — CGPA 8.4',
  },
  {
    file: 'data_analyst_fresher.pdf',
    name: 'Diya Test Candidate', email: 'diya.qa@example.com', city: 'Pune, Maharashtra',
    summary: 'Statistics graduate looking for an entry-level Data Analyst role.',
    skills: ['SQL', 'Python', 'Pandas', 'Excel', 'Power BI', 'Tableau', 'Statistics', 'Data Visualization'],
    exp: ['Analytics Intern (synthetic) — SQL reporting and Power BI dashboards for sales data, 6 months.'],
    edu: 'B.Sc Statistics, 2026',
  },
  {
    file: 'mechanical_diploma.pdf',
    name: 'Kabir Test Candidate', email: 'kabir.qa@example.com', city: 'Chennai, Tamil Nadu',
    summary: 'Diploma in Mechanical Engineering seeking a trainee/apprentice role in manufacturing.',
    skills: ['AutoCAD', 'SolidWorks', 'CNC Machining', 'Quality Inspection', 'Lean Manufacturing', 'GD&T'],
    exp: ['Shop-floor trainee (synthetic) — CNC operations and quality checks, 4 months.'],
    edu: 'Diploma in Mechanical Engineering, 2026',
  },
];

const html = p => `<!doctype html><html><head><meta charset="utf-8"><style>
body{font-family:Arial,Helvetica,sans-serif;margin:40px;color:#111;font-size:12pt}
h1{margin:0;font-size:22pt}h2{font-size:13pt;border-bottom:1px solid #999;margin-top:18px}
.c{color:#444}</style></head><body>
<h1>${p.name}</h1><div class="c">${p.email} · ${p.city} · +91 90000 00000</div>
<p style="font-size:9pt;color:#888">SYNTHETIC TEST DATA — not a real person (CampusPe QA assignment)</p>
<h2>Summary</h2><p>${p.summary}</p>
<h2>Skills</h2><p>${p.skills.join(', ')}</p>
<h2>Experience</h2><ul>${p.exp.map(e => `<li>${e}</li>`).join('')}</ul>
<h2>Education</h2><p>${p.edu}</p></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const p of profiles) {
  await page.setContent(html(p));
  await page.pdf({ path: path.join(dir, p.file), format: 'A4' });
  console.log('wrote', p.file);
}
fs.writeFileSync(path.join(dir, 'profiles.json'), JSON.stringify(profiles, null, 2));
// Negative-test fixtures
fs.writeFileSync(path.join(dir, 'not_a_resume.txt'), 'plain text file — should be rejected (only .pdf/.docx accepted)');
fs.writeFileSync(path.join(dir, 'fake.pdf'), 'this is not really a PDF');
await browser.close();
