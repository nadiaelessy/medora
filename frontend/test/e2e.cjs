const { chromium } = require('playwright'); (async () => {
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const pg = await ctx.newPage();
const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
await pg.goto('http://127.0.0.1:5199/'); await pg.waitForSelector('input[type=email]');
await pg.fill('input[type=email]', 'admin@shifa.ps'); await pg.locator('input[type=email]').blur(); await pg.waitForSelector('.hosp'); ok(await pg.locator('.hosp').innerText() === 'مستشفى الشفاء', 'login shows hospital after e-mail');
await pg.screenshot({ path: 'test/login.png' });
await pg.fill('input#pw', 'x'); await pg.click('button[type=submit]');
await pg.waitForSelector('.cards'); ok(await pg.locator('.subbar').count() === 1, 'subscription warning banner (5 days left)');
await pg.waitForTimeout(400); await pg.screenshot({ path: 'test/dash.png', fullPage: true }); 
ok(await pg.locator('nav a').count() >= 6, 'nav has allowed routes');
await pg.click('nav a:has-text("إدارة السجلات")'); await pg.waitForSelector('tr.click'); ok((await pg.locator('tr.click').first().innerText()).includes('أدرينالين'), 'inventory lists item');
await pg.click('tr.click'); await pg.waitForSelector('.md h3'); ok(true, 'item modal opens'); await pg.keyboard.press('Escape'); ok(await pg.locator('.ov').count() === 0, 'Escape closes modal');
await pg.click('nav a:has-text("الصرف")'); await pg.selectOption('.panel select >> nth=0', '1'); await pg.waitForSelector('text=ترتيب الصرف'); ok((await pg.locator('.panel tbody tr').first().innerText()).includes('➜'), 'FEFO first batch marked');
await pg.fill('.panel input[type=number]', '2'); await pg.click('text=تأكيد الصرف'); await pg.waitForSelector('#toast.show'); ok((await pg.locator('#toast').innerText()).includes('تم الصرف'), 'online dispense');
await pg.click('.top .emg'); await pg.waitForSelector('.emg-row'); await pg.keyboard.press('Escape');
// offline
await ctx.setOffline(true); await pg.evaluate(() => window.dispatchEvent(new Event('offline'))); await pg.waitForSelector('.status.offline');
await pg.selectOption('.panel select >> nth=0', '1'); await pg.click('text=تأكيد الصرف'); await pg.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('محلياً'));
ok((await pg.locator('.status').innerText()).includes('1'), 'offline op queued (status bar shows pending)');
await pg.click('.top .emg'); await pg.waitForSelector('.emg-row'); await pg.click('.emg-row button >> nth=1'); await pg.click('.md .btn.emg'); await pg.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('محلياً'));
ok((await pg.locator('.status').innerText()).includes('2'), 'offline emergency queued');
await ctx.setOffline(false); await pg.evaluate(() => window.dispatchEvent(new Event('online')));
await pg.waitForFunction(() => !document.querySelector('.status')?.textContent.includes('بانتظار'), null, { timeout: 15000 }); ok(true, 'queue synced after reconnect');
// a slow (hung) server is not "offline": the first slow ping keeps the status, the second one in a row flips it, an answer restores it
await pg.evaluate(() => { window.__f = window.fetch; window.fetch = (u, o) => String(u).includes('/api/ping') ? new Promise((_, rej) => { o && o.signal && o.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))); }) : window.__f(u, o); window.dispatchEvent(new Event('online')); });
await pg.waitForTimeout(10800); ok(await pg.locator('.status.offline').count() === 0, 'one slow ping does not switch the status to offline');
await pg.evaluate(() => window.dispatchEvent(new Event('online'))); await pg.waitForSelector('.status.offline', { timeout: 13000 }); ok(true, 'two slow pings in a row switch to offline');
await pg.evaluate(() => { window.fetch = window.__f; window.dispatchEvent(new Event('online')); }); await pg.waitForFunction(() => !document.querySelector('.status.offline'), null, { timeout: 8000 }); ok(true, 'status recovers when the server answers again');
await pg.click('.top button[title="الإشعارات"]'); await pg.waitForSelector('.nrow'); ok(true, 'notifications page');
await pg.click('nav a:has-text("إدارة المستخدمين")'); await pg.waitForSelector('tr'); await pg.click('td button:has-text("الصلاحيات")'); await pg.waitForSelector('.md input[type=checkbox]'); ok(true, 'permissions dialog'); await pg.keyboard.press('Escape');
const shots = { 'البحث والتصفية': 'search', 'التقارير': 'reports', 'إدارة المستخدمين': 'users', 'الصلاحيات': 'perms', 'الإشعارات': 'notif', 'الملف والإعدادات': 'profile', 'نظام التصميم': 'design', 'إدارة السجلات': 'records' };
for (const t of ['سجل الحركة', 'التبرعات', 'الأقسام', 'سجل التدقيق']) { await pg.click(`nav a:has-text("${t}")`); await pg.waitForTimeout(250); }
for (const [t, f] of Object.entries(shots)) { await pg.click(`nav a:has-text("${t}")`); await pg.waitForTimeout(450); ok(await pg.locator('.err').count() === 0, 'page ok: ' + t); await pg.screenshot({ path: `test/p-${f}.png` }); }
await pg.screenshot({ path: 'test/shot.png' });
await pg.click('.top button[title="خروج"]'); await pg.waitForSelector('input[type=email]'); ok(true, 'logout');
await pg.fill('input[type=email]', 'x@expired.ps'); await pg.locator('input[type=email]').blur(); await pg.waitForSelector('.expired'); ok(true, 'expired hospital message on e-mail');
await pg.fill('input#pw', 'x'); await pg.click('button[type=submit]'); await pg.waitForTimeout(300); ok((await pg.locator('.expired').innerText()).includes('انتهى اشتراك'), 'expired message on login 403');
await pg.screenshot({ path: 'test/expired.png' });
console.log(errs.length ? errs.join('\n') : 'no console errors'); await b.close();
})();
