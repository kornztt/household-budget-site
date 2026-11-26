// 家计本探针：在桌面 1280x720 与手机 390x844 下点遍每个控件，确认数据真的变了、控制台零报错。
import { firefox } from '/home/hatch/workspace/pw-test/node_modules/playwright/index.mjs';

const BASE = 'http://127.0.0.1:8123/index.html';
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  —  ' + detail : ''));
}

const browser = await firefox.launch({
  headless: false,
  firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.software-webgl': true, 'gfx.webrender.software': true },
  env: { ...process.env, LIBGL_ALWAYS_SOFTWARE: '1', GALLIUM_DRIVER: 'llvmpipe', MOZ_DISABLE_CONTENT_SANDBOX: '1' },
});

async function newPage(w, h) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('requestfailed', (r) => errors.push('reqfail: ' + r.url()));
  return { page, errors };
}

// ---------- 桌面 ----------
{
  const { page, errors } = await newPage(1280, 720);
  await page.goto(BASE + '#/overview', { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(1200);
  const text = await page.evaluate(() => document.body.innerText);
  check('总览：收入/支出/结余卡片有数字', /本月收入/.test(text) && /¥18,000/.test(text) && /¥11,067/.test(text) && /¥6,933/.test(text), text.slice(0, 120).replace(/\n/g, ' | '));
  check('总览：环形图已渲染', await page.evaluate(() => document.querySelectorAll('#view-overview svg circle').length >= 8), 'circles present');
  check('总览：购物超支标红', /已超支/.test(text), '购物 ¥2,974 / ¥1,500');
  check('总览：最近记账有 6 行', await page.evaluate(() => document.querySelectorAll('#view-overview tbody tr').length === 6));

  // 导航到每个视图
  for (const v of ['ledger', 'budget', 'tools', 'report']) {
    await page.click('[data-nav="' + v + '"]');
    await page.waitForTimeout(500);
    const visible = await page.evaluate((vv) => !document.getElementById('view-' + vv).hidden, v);
    check('导航到' + v + '视图可见', visible);
  }

  // 记账：加一笔
  await page.click('[data-nav="ledger"]');
  await page.waitForTimeout(400);
  const before = await page.evaluate(() => document.body.innerText.match(/共 (\d+) 笔/)?.[1]);
  await page.fill('#fAmount', '268');
  await page.fill('#fNote', '探针测试外卖');
  await page.click('#txForm button[type="submit"]');
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => document.body.innerText.match(/共 (\d+) 笔/)?.[1]);
  check('记账：加一笔后笔数+1', Number(after) === Number(before) + 1, before + ' -> ' + after);
  const hasNew = await page.evaluate(() => document.body.innerText.includes('探针测试外卖'));
  check('记账：新账出现在明细里', hasNew);
  // 刷新后还在（localStorage）
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(800);
  check('记账：刷新后新账仍在', await page.evaluate(() => document.body.innerText.includes('探针测试外卖')));
  // 编辑：点第一条的编辑，改金额
  await page.click('[data-nav="ledger"]');
  await page.waitForTimeout(400);
  await page.click('[data-edit] >> nth=0');
  await page.waitForTimeout(400);
  const editVisible = await page.evaluate(() => document.body.innerText.includes('编辑这笔账'));
  check('记账：点编辑进入编辑模式', editVisible);
  await page.click('#cancelEdit');
  await page.waitForTimeout(400);
  // 删除探针那笔
  const delBtn = await page.$('text=探针测试外卖');
  check('记账：探针账可定位到行', !!delBtn);
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#view-ledger tbody tr')];
    const row = rows.find((r) => r.innerText.includes('探针测试外卖'));
    row.querySelector('[data-del]').click();
  });
  await page.waitForTimeout(500);
  check('记账：删一笔后消失', await page.evaluate(() => !document.body.innerText.includes('探针测试外卖')));

  // 预算：把餐饮预算 2500 改成 2000，保存后总览同步
  await page.click('[data-nav="budget"]');
  await page.waitForTimeout(400);
  await page.fill('#bud-food', '2000');
  await page.click('#saveBudgets');
  await page.waitForTimeout(500);
  check('预算：保存提示出现', await page.evaluate(() => document.body.innerText.includes('预算已保存')));
  await page.click('[data-nav="overview"]');
  await page.waitForTimeout(500);
  check('预算：总览里餐饮预算变为 ¥2,000', await page.evaluate(() => document.body.innerText.includes('¥2,000')));
  // 改回去
  await page.click('[data-nav="budget"]');
  await page.waitForTimeout(400);
  await page.fill('#bud-food', '2500');
  await page.click('#saveBudgets');
  await page.waitForTimeout(400);

  // 工具：50/30/20 改收入为 20000
  await page.click('[data-nav="tools"]');
  await page.waitForTimeout(400);
  await page.fill('#inIncome', '20000');
  await page.waitForTimeout(400);
  const calc1 = await page.evaluate(() => document.getElementById('rNeed').textContent + '/' + document.getElementById('rWant').textContent + '/' + document.getElementById('rSave').textContent);
  check('工具：50/30/20 收入 20000 算出 10000/6000/4000', calc1 === '¥10,000/¥6,000/¥4,000', calc1);
  // 储蓄目标：目标 120000，已有 20000，每月 5000 -> 20 个月
  await page.fill('#inTarget', '120000');
  await page.fill('#inHave', '20000');
  await page.fill('#inMonthly', '5000');
  await page.waitForTimeout(400);
  const goal = await page.evaluate(() => document.getElementById('goalOut').innerText);
  check('工具：储蓄目标算出 20 个月', /20 个月/.test(goal), goal);
  // 报表
  await page.click('[data-nav="report"]');
  await page.waitForTimeout(500);
  check('报表：柱状图已渲染', await page.evaluate(() => document.querySelectorAll('#view-report svg rect').length >= 12), 'bars present');
  check('报表：分类明细 8 行', await page.evaluate(() => document.querySelectorAll('#view-report tbody tr').length === 8));

  // 横向溢出检查
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('桌面：无横向溢出', overflow <= 0, 'overflow=' + overflow);
  check('桌面：控制台零报错', errors.length === 0, errors.join(' ; ') || 'none');
  await page.close();
}

// ---------- 手机 ----------
{
  const { page, errors } = await newPage(390, 844);
  await page.goto(BASE + '#/overview', { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(1000);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('手机：无横向溢出', overflow <= 0, 'overflow=' + overflow);
  check('手机：总览数字可见', await page.evaluate(() => /¥18,000/.test(document.body.innerText)));
  await page.click('[data-nav="ledger"]');
  await page.waitForTimeout(500);
  check('手机：记账页可达', await page.evaluate(() => !document.getElementById('view-ledger').hidden));
  const overflow2 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('手机记账页：无横向溢出', overflow2 <= 0, 'overflow=' + overflow2);
  await page.click('[data-nav="tools"]');
  await page.waitForTimeout(500);
  check('手机：工具页可达且计算器有值', await page.evaluate(() => document.getElementById('rNeed').textContent.includes('¥')));
  check('手机：控制台零报错', errors.length === 0, errors.join(' ; ') || 'none');
  await page.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log('\n== 探针汇总：' + (results.length - failed.length) + '/' + results.length + ' 通过 ==');
if (failed.length) { console.log('失败项：' + failed.map((f) => f.name).join('；')); process.exit(1); }
