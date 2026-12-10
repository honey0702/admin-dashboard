#!/usr/bin/env node
/**
 * Mobile layout audit (WebKit ≈ iPhone Safari, Chromium ≈ Android Chrome).
 *
 *   node scripts/mobile-audit.mjs                 full run (both engines, both themes)
 *   node scripts/mobile-audit.mjs --quick         2 phone sizes + landscape, WebKit only
 *   node scripts/mobile-audit.mjs --engine=chromium --only=settings,expenses
 *   node scripts/mobile-audit.mjs --no-shots      skip screenshots
 *
 * Starts its own Vite dev servers: one in offline demo mode (VITE_DEMO_MODE=true, seed data,
 * no login) for the app, one in normal mode for the login / sign-up screens. No credentials
 * are used or stored. Screenshots: mobile-audit/<engine>-<device>/<theme>/<state>.png.
 * Exit code 1 when any check fails; the report is printed and saved to mobile-audit/report.json.
 *
 * Checks per state:
 *  (a) no horizontal page scroll: documentElement.scrollWidth <= innerWidth
 *  (b) every visible control (button, link, input, select, textarea, tab) is inside the viewport
 *      horizontally, unless it sits in an intentional scroller (scroll-snap tab bar, data table)
 *  (c) no control is covered by a fixed/sticky bar: scroll it to the centre, then
 *      document.elementFromPoint at its centre must be the control itself
 *  (d) no clipped text (overflow hidden without ellipsis, cut by a clipping ancestor) and no
 *      "one word per line" squeezed text
 *  (e) touch targets at least 44x44px on touch viewports
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'mobile-audit');
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const DEMO_PORT = 5301;
const AUTH_PORT = 5302;

const PHONES = [
  { name: '320x568', width: 320, height: 568 },
  { name: '360x740', width: 360, height: 740 },
  { name: '375x667', width: 375, height: 667 },
  { name: '390x844', width: 390, height: 844 },
  { name: '412x915', width: 412, height: 915 },
  { name: '430x932', width: 430, height: 932 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '844x390-landscape', width: 844, height: 390 },
];
const DESKTOP = [{ name: '1280x900-desktop', width: 1280, height: 900, desktop: true }, { name: '1440x900-desktop', width: 1440, height: 900, desktop: true }];

let RUNS;
if (args.quick) {
  RUNS = [{ engine: 'webkit', devices: PHONES.filter((d) => ['320x568', '390x844', '844x390-landscape'].includes(d.name)) }];
} else {
  RUNS = [
    { engine: 'webkit', devices: [...PHONES, ...DESKTOP] },
    { engine: 'chromium', devices: PHONES.filter((d) => ['360x740', '412x915', '844x390-landscape'].includes(d.name)) },
    // Android system font scaling (~150%): rem-based text grows; layouts must still hold.
    { engine: 'chromium', devices: [{ name: '360x740-font150', width: 360, height: 740, fontScale: 1.5 }], themes: ['light'] },
  ];
}
if (args.engine && args.engine !== 'all') RUNS = RUNS.filter((r) => r.engine === args.engine);
const THEMES = ['light', 'dark'];

/* ------------------------------ states ------------------------------ */

const click = async (page, locator) => { await locator.first().click(); await page.waitForTimeout(450); };
const visibleFirst = (page, selector) => page.locator(`${selector} >> visible=true`).first();
const DELIVERY_TABS = ['Action queue', 'Out for delivery', 'Delivered', 'Not delivered', 'All orders'];

const STATES = [
  { name: 'overview', route: '/' },
  { name: 'overview-menu-drawer', route: '/', mobileOnly: true, setup: (p) => click(p, p.getByRole('button', { name: 'Open menu' })) },
  { name: 'overview-avatar-menu', route: '/', setup: (p) => click(p, p.getByRole('button', { name: 'Account menu' })) },
  { name: 'overview-search', route: '/', setup: (p) => click(p, visibleFirst(p, 'button[aria-label="Search (Ctrl+K)"]')) },
  { name: 'sales', route: '/sales' },
  { name: 'sales-detail', route: '/sales', setup: (p) => click(p, visibleFirst(p, 'button[aria-label^="View S-"]')) },
  { name: 'sales-toast', route: '/sales', setup: (p) => click(p, p.locator('button:has(svg.lucide-download) >> visible=true')) },
  { name: 'sales-empty', route: '/sales', setup: async (p) => { await p.getByLabel('Search sales').fill('zzzz-no-match'); await p.waitForTimeout(300); } },
  { name: 'newsale', route: '/sales/new' },
  { name: 'newsale-cart', route: '/sales/new', setup: async (p) => { const add = p.locator('button[aria-label^="Add "] >> visible=true'); for (let i = 0; i < 3; i += 1) await add.nth(i).click(); await p.waitForTimeout(300); } },
  { name: 'newsale-sheet', route: '/sales/new', compactOnly: true, setup: async (p) => { const add = p.locator('button[aria-label^="Add "] >> visible=true'); for (let i = 0; i < 3; i += 1) await add.nth(i).click(); await click(p, p.getByRole('button', { name: /View cart/ })); } },
  ...DELIVERY_TABS.flatMap((tab) => {
    const slug = tab.toLowerCase().replace(/\s+/g, '-');
    const openTab = (p) => click(p, p.getByRole('tab', { name: new RegExp(`^${tab}`) }));
    return [
      { name: `delivery-${slug}`, route: '/home-delivery', setup: openTab },
      { name: `delivery-${slug}-order`, route: '/home-delivery', optional: true, setup: async (p) => { await openTab(p); await click(p, visibleFirst(p, 'button[aria-label^="Open order"]')); } },
    ];
  }),
  { name: 'delivery-new-order', route: '/home-delivery', setup: (p) => click(p, p.getByRole('button', { name: 'New order' })) },
  { name: 'delivery-import-csv', route: '/home-delivery', setup: (p) => click(p, p.getByRole('button', { name: 'Import CSV' })) },
  { name: 'inventory', route: '/inventory' },
  { name: 'inventory-actions', route: '/inventory', setup: (p) => click(p, visibleFirst(p, 'button[aria-label^="Actions for"]')) },
  { name: 'inventory-export-menu', route: '/inventory', setup: (p) => click(p, p.getByRole('button', { name: /^Export/ })) },
  { name: 'inventory-import-menu', route: '/inventory', setup: (p) => click(p, p.getByRole('button', { name: /^Import CSV/ })) },
  { name: 'inventory-add', route: '/inventory', setup: (p) => click(p, p.getByRole('button', { name: 'Add design' })) },
  { name: 'inventory-edit', route: '/inventory', setup: async (p) => { await click(p, visibleFirst(p, 'button[aria-label^="Actions for"]')); await click(p, p.getByRole('menuitem', { name: 'Edit design' })); } },
  { name: 'inventory-restock', route: '/inventory', setup: async (p) => { await click(p, visibleFirst(p, 'button[aria-label^="Actions for"]')); await click(p, p.getByRole('menuitem', { name: 'Add stock' })); } },
  { name: 'inventory-damage', route: '/inventory', setup: async (p) => { await click(p, visibleFirst(p, 'button[aria-label^="Actions for"]')); await click(p, p.getByRole('menuitem', { name: 'Log damage' })); } },
  { name: 'inventory-details', route: '/inventory', setup: (p) => click(p, visibleFirst(p, 'button[aria-expanded="false"]:has(svg.lucide-chevron-down)')) },
  { name: 'inventory-empty', route: '/inventory', setup: async (p) => { await p.getByLabel('Search inventory').fill('zzzz-no-match'); await p.waitForTimeout(300); } },
  { name: 'expenses', route: '/expenses' },
  { name: 'expenses-add', route: '/expenses', setup: (p) => click(p, visibleFirst(p, 'button:has-text("Add expense")')) },
  { name: 'expenses-category-menu', route: '/expenses', setup: async (p) => { await click(p, visibleFirst(p, 'button:has-text("Add expense")')); await click(p, p.locator('#exp-cat')); } },
  { name: 'expenses-edit', route: '/expenses', setup: (p) => click(p, visibleFirst(p, 'button[aria-label="Edit expense"]')) },
  { name: 'expenses-delete', route: '/expenses', setup: (p) => click(p, visibleFirst(p, 'button[aria-label="Delete expense"]')) },
  { name: 'summary', route: '/daily-summary' },
  { name: 'summary-yesterday', route: '/daily-summary', setup: (p) => click(p, p.getByRole('button', { name: 'Yesterday' })) },
  { name: 'settings', route: '/settings' },
  { name: 'settings-free-rule', route: '/settings', setup: async (p) => { await p.locator('select >> visible=true').first().selectOption('free'); await p.waitForTimeout(200); } },
  { name: 'settings-reset-armed', route: '/settings', setup: (p) => click(p, p.getByRole('button', { name: /Reset demo data/ })) },
  { name: 'login', route: '/login', auth: true },
  { name: 'login-errors', route: '/login', auth: true, setup: (p) => click(p, p.locator('button[type="submit"]')) },
  { name: 'signup', route: '/signup', auth: true },
];

/* ------------------------------ in-page checks ------------------------------ */

function auditPage({ touch }) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const issues = [];
  const describe = (el) => {
    const label = el.getAttribute('aria-label') || el.getAttribute('placeholder') || (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return `<${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}> "${label}"`;
  };
  const isVisible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false;
    }
    return true;
  };
  // Intentional sideways scrollers: snap tab/chip bars and data tables.
  const scrollerOf = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const ox = getComputedStyle(p).overflowX;
      if ((ox === 'auto' || ox === 'scroll') && p.scrollWidth > p.clientWidth + 1) return p;
    }
    return null;
  };
  // Intentional = a snap tab/chip bar, or a scroller explicitly marked data-scroll-x="intentional".
  const intentional = (sc) => sc && (getComputedStyle(sc).scrollSnapType !== 'none' || sc.dataset.scrollX === 'intentional');

  if (document.documentElement.scrollWidth > vw) issues.push({ check: 'a-page-scroll-x', el: 'html', detail: `scrollWidth ${document.documentElement.scrollWidth} > ${vw}` });

  // Scope: the top-most open dialog / menu when one is open, otherwise the whole page.
  const overlays = [...document.querySelectorAll('[role="dialog"], [role="menu"]')].filter(isVisible);
  const scope = overlays.length ? overlays[overlays.length - 1] : document.body;
  const controls = [...scope.querySelectorAll('button, a[href], input:not([type="hidden"]):not([type="file"]), select, textarea, [role="tab"]')]
    .filter((el) => isVisible(el) && !el.closest('.sr-only'));

  for (const el of controls) {
    const r = el.getBoundingClientRect();
    if (r.left < -1 || r.right > vw + 1) {
      const sc = scrollerOf(el);
      if (!sc) issues.push({ check: 'b-offscreen', el: describe(el), detail: `x ${Math.round(r.left)}..${Math.round(r.right)} of ${vw}` });
      else if (!intentional(sc)) issues.push({ check: 'b-hidden-scroller', el: describe(el), detail: 'only reachable by an unmarked sideways scroll' });
    }
    if (touch && (r.height < 43.5 || r.width < 43.5) && !['checkbox', 'radio'].includes(el.type)) {
      issues.push({ check: 'e-small-target', el: describe(el), detail: `${Math.round(r.width)}x${Math.round(r.height)}` });
    }
  }

  // (c) covered by a fixed / sticky bar. Only when the page itself scrolls (dialogs scroll their body).
  const startY = window.scrollY;
  const startScrollers = new Map();
  for (const el of controls.slice(0, 160)) {
    const sc = scrollerOf(el);
    if (sc && !startScrollers.has(sc)) startScrollers.set(sc, sc.scrollLeft);
    el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    const r = el.getBoundingClientRect();
    if (r.height > vh * 0.7 || r.width < 2) continue;
    const cx = Math.min(vw - 2, Math.max(1, r.left + r.width / 2));
    const cy = Math.min(vh - 2, Math.max(1, r.top + r.height / 2));
    const hit = document.elementFromPoint(cx, cy);
    if (!hit || el === hit || el.contains(hit) || hit.contains(el)) continue;
    const label = hit.closest('label');
    if (label && (label.control === el || label.contains(el))) continue;
    if (el.labels && [...el.labels].some((l) => l.contains(hit))) continue;
    // Intentional, temporary overlays: a toast, or a menu/popover the state opened on purpose.
    if (hit.closest('[role="status"], [role="alert"], [role="menu"], [role="listbox"]')) continue;
    if ([...document.querySelectorAll('[aria-expanded="true"]')].some((t) => t.parentElement?.contains(hit) && !t.contains(hit) && !t.parentElement.contains(el))) continue;
    let bar = hit;
    while (bar && bar !== document.body && !['fixed', 'sticky'].includes(getComputedStyle(bar).position)) bar = bar.parentElement;
    issues.push({ check: 'c-covered', el: describe(el), detail: `covered by ${bar && bar !== document.body ? describe(bar) : describe(hit)}` });
  }
  window.scrollTo({ top: startY, behavior: 'instant' });
  for (const [sc, left] of startScrollers) sc.scrollLeft = left;

  // (d) clipped / squeezed text
  const textEls = [...scope.querySelectorAll('p, span, h1, h2, h3, h4, label, td, th, dt, dd, li, strong, button, a')].filter((el) => {
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
    return own && isVisible(el) && !el.closest('.sr-only');
  });
  for (const el of textEls) {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const text = el.textContent.trim();
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
    if (text.length >= 10 && /\s/.test(text) && r.width < 56 && r.height > lh * 2.6) {
      issues.push({ check: 'd-one-word-per-line', el: describe(el), detail: `${Math.round(r.width)}px wide, ${Math.round(r.height / lh)} lines` });
    }
    const clampsY = cs.webkitLineClamp && cs.webkitLineClamp !== 'none';
    if (['hidden', 'clip'].includes(cs.overflowX) && el.scrollWidth > el.clientWidth + 1 && cs.textOverflow !== 'ellipsis') {
      issues.push({ check: 'd-clipped-x', el: describe(el), detail: `${el.scrollWidth} > ${el.clientWidth}` });
    }
    if (['hidden', 'clip'].includes(cs.overflowY) && !clampsY && el.scrollHeight > el.clientHeight + 2 && cs.textOverflow !== 'ellipsis') {
      issues.push({ check: 'd-clipped-y', el: describe(el), detail: `${el.scrollHeight} > ${el.clientHeight}` });
    }
    for (let p = el.parentElement, depth = 0; p && p !== document.body && depth < 8; p = p.parentElement, depth += 1) {
      const pcs = getComputedStyle(p);
      if (['auto', 'scroll'].includes(pcs.overflowX)) break; // inside a scroller: reachable, covered by check (b)
      if (['hidden', 'clip'].includes(pcs.overflowX) && !['auto', 'scroll'].includes(pcs.overflowY) && !el.closest('.truncate, [class*="line-clamp"]')) {
        const pr = p.getBoundingClientRect();
        if (r.right > pr.right + 1 || r.left < pr.left - 1) issues.push({ check: 'd-clipped-by-ancestor', el: describe(el), detail: `cut by ${describe(p)}` });
        break;
      }
    }
  }
  return issues;
}

/* ------------------------------ runner ------------------------------ */

function startServer(port, demo) {
  const env = { ...process.env, VITE_DEMO_MODE: demo ? 'true' : 'false' };
  const child = spawn(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), '--port', String(port), '--strictPort'], { cwd: ROOT, env, stdio: 'ignore' });
  return child;
}

async function waitFor(url, timeoutMs = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try { const r = await fetch(url); if (r.ok) return; } catch { /* not up yet */ }
    await new Promise((res) => setTimeout(res, 400));
  }
  throw new Error(`Server did not start: ${url}`);
}

const only = args.only ? String(args.only).split(',') : null;
const servers = [startServer(DEMO_PORT, true), startServer(AUTH_PORT, false)];
const stop = () => servers.forEach((s) => { try { s.kill(); } catch { /* gone */ } });
process.on('exit', stop);
process.on('SIGINT', () => { stop(); process.exit(130); });

const report = [];
let failures = 0;
try {
  await Promise.all([waitFor(`http://localhost:${DEMO_PORT}/`), waitFor(`http://localhost:${AUTH_PORT}/`)]);
  for (const run of RUNS) {
    const browser = await (run.engine === 'webkit' ? webkit : chromium).launch();
    for (const device of run.devices) {
      const touch = !device.desktop;
      const compact = device.width < 1280;
      for (const theme of run.themes || THEMES) {
        const context = await browser.newContext({
          viewport: { width: device.width, height: device.height },
          deviceScaleFactor: touch ? 2 : 1,
          isMobile: touch && run.engine === 'chromium' ? true : undefined,
          hasTouch: touch,
          reducedMotion: 'reduce',
          acceptDownloads: true,
        });
        await context.addInitScript(([t, scale]) => {
          localStorage.setItem('rang-poster-co:theme:v2', t);
          if (scale) {
            const style = document.createElement('style');
            style.textContent = `html { font-size: ${scale * 100}% !important; } body { font-size: ${15 * scale}px !important; }`;
            const add = () => (document.head || document.documentElement).appendChild(style);
            if (document.documentElement) add(); else document.addEventListener('DOMContentLoaded', add, { once: true });
          }
        }, [theme, device.fontScale || 0]);
        const page = await context.newPage();
        const pageErrors = [];
        page.on('pageerror', (e) => pageErrors.push(e.message));
        let n = 0;
        for (const state of STATES) {
          if (only && !only.some((o) => state.name.startsWith(o))) continue;
          if (state.mobileOnly && device.width >= 1024) continue;
          if (state.compactOnly && !compact) continue;
          n += 1;
          const port = state.auth ? AUTH_PORT : DEMO_PORT;
          const id = `${run.engine}-${device.name} ${theme} ${state.name}`;
          try {
            await page.goto(`http://localhost:${port}/?audit=${n}#${state.route}`);
            await page.waitForFunction(() => (document.body.innerText || '').length > 80, null, { timeout: 20000 });
            await page.waitForTimeout(500);
            if (state.setup) await state.setup(page);
            await page.waitForTimeout(250);
            const issues = await page.evaluate(auditPage, { touch });
            if (!args['no-shots']) {
              const dir = path.join(OUT, `${run.engine}-${device.name}`, theme);
              fs.mkdirSync(dir, { recursive: true });
              await page.screenshot({ path: path.join(dir, `${state.name}.png`) });
            }
            const errs = pageErrors.splice(0).map((m) => ({ check: 'js-error', el: '-', detail: m }));
            const all = [...issues, ...errs];
            report.push({ id, issues: all });
            failures += all.length;
            console.log(`${all.length ? 'FAIL' : 'ok  '} ${id}${all.length ? ` (${all.length})` : ''}`);
            for (const i of all.slice(0, 8)) console.log(`       ${i.check}: ${i.el} — ${i.detail}`);
          } catch (error) {
            if (state.optional && /Timeout|waiting for/.test(error.message)) { console.log(`skip ${id} (nothing to open)`); continue; }
            failures += 1;
            report.push({ id, issues: [{ check: 'state-error', el: '-', detail: error.message.split('\n')[0] }] });
            console.log(`FAIL ${id} — could not reach state: ${error.message.split('\n')[0]}`);
          }
        }
        await context.close();
      }
    }
    await browser.close();
  }
} finally {
  stop();
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
const byCheck = {};
for (const r of report) for (const i of r.issues) byCheck[i.check] = (byCheck[i.check] || 0) + 1;
console.log(`\n${report.length} states audited, ${failures} issue(s).`, byCheck);
process.exit(failures ? 1 : 0);
