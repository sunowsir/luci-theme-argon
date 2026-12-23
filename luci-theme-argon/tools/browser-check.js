const { chromium } = require('/home/sun/Code/1.Clone/deepseek-harness/node_modules/.pnpm/playwright@1.61.1/node_modules/playwright');
const BASE = process.argv[2] || 'http://192.168.122.112';
const out = [];
const say = (...a) => { const s = a.join(' '); out.push(s); console.log(s); };

(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const pg = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = [];
  pg.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 100)); });

  // ---- 登录 ----
  await pg.goto(BASE + '/cgi-bin/luci/', { waitUntil: 'domcontentloaded' });
  await pg.fill('input[name=luci_username]', 'root');
  await pg.fill('input[name=luci_password]', '');
  await pg.click('button[type=submit], input[type=submit]');
  await pg.waitForLoadState('networkidle');
  say('登录: ' + (await pg.title()));

  const pending = async () => pg.evaluate(async () => {
    try {
      const r = await ubus.call('uci', 'get', { config: 'argon' });
      const g = (r.values && r.values['argon']) || {};
      const sec = (r.values && r.values['argon@global[0]']) || g['@global[0]'] || {};
      return JSON.stringify({ keys: Object.keys(sec).slice(0, 40) });
    } catch (e) { return 'ERR ' + e.message; }
  });

  // ---- A. 主题配置页的保存 ----
  await pg.goto(BASE + '/cgi-bin/luci/admin/system/argon-config', { waitUntil: 'networkidle' });
  await pg.waitForTimeout(2000);
  const tog = pg.locator('button:has-text("Show advanced settings")');
  if (await tog.count()) { await tog.first.click(); await pg.waitForTimeout(600); }
  const inp = pg.locator("input[id$='get_timeout']");
  say('A. get_timeout 可见: ' + await inp.first.isVisible());
  await inp.first.fill('45');
  await inp.first.dispatchEvent('change');
  await inp.first.dispatchEvent('input');
  await pg.waitForTimeout(800);
  say('A. 改动后的待提交状态: ' + await pending());

  await pg.locator("button:has-text('Save current settings')").first.click();
  await pg.waitForTimeout(2500);
  const modal = await pg.evaluate(() => {
    const m = document.querySelector('.cbi-modal, .modal, [role=dialog]');
    if (!m) return { 有弹窗: false };
    return { 有弹窗: true, 文本: m.innerText.replace(/\s+/g, ' ').slice(0, 200),
             按钮: [...m.querySelectorAll('button')].map(x => x.textContent.trim()) };
  });
  say('A. 保存弹窗: ' + JSON.stringify(modal));
  for (const lb of ['Save & Apply', 'Apply unchecked overlay', 'Apply']) {
    const btn = pg.locator(`button:has-text("${lb}")`);
    if (await btn.count()) { say('A. 点击弹窗按钮: ' + lb); await btn.first.click(); await pg.waitForTimeout(2500); break; }
  }
  await pg.waitForTimeout(1500);
  say('A. 点完之后的待提交状态: ' + await pending());

  // ---- B. 内置 LuCI 页面的保存（对照组）----
  await pg.goto(BASE + '/cgi-bin/luci/admin/system/admin', { waitUntil: 'networkidle' });
  await pg.waitForTimeout(1800);
  const host = pg.locator("input[id$='hostname']").first();
  if (await host.count()) {
    const cur = await host.inputValue();
    say('B. 当前主机名: ' + cur);
    await host.fill(cur + '-probe');
    await host.dispatchEvent('change');
    await host.dispatchEvent('input');
    await pg.waitForTimeout(800);
    const btn = pg.locator("button:has-text('Save & Apply'), button:has-text('Save')").first();
    if (await btn.count()) {
      await btn.click();
      await pg.waitForTimeout(2500);
      const m2 = await pg.evaluate(() => {
        const m = document.querySelector('.cbi-modal, .modal, [role=dialog]');
        return m ? { 文本: m.innerText.replace(/\s+/g, ' ').slice(0, 160),
                     按钮: [...m.querySelectorAll('button')].map(x => x.textContent.trim()) } : { 有弹窗: false };
      });
      say('B. 保存弹窗: ' + JSON.stringify(m2));
    } else { say('B. 找不到保存按钮'); }
  } else { say('B. 找不到主机名输入框'); }

  say('JS 错误: ' + (errs.length ? JSON.stringify(errs.slice(0, 5)) : '无'));
  await b.close();
})().catch(e => { console.log('FATAL ' + e.message); process.exit(1); });
