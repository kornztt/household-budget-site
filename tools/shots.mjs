// 家计本截图：真实渲染 4 张，01 总览（封面，1280x1280 全页入镜）/ 02 记账 / 03 工具 / 04 手机总览。
// v4 改动（第 3 轮 1581/7111 下滑后的诊断修复）：
// 01 由报表页换回总览——v3 用报表当封面是跌分主因：首屏是密图表不是产品，总览 1183px 高正好整页入镜；
// 03 由 720 改 820 高——工具页 799px 高，720 会把储蓄目标的提示行拦腰切断；
// 04 改按“最近记账第 5 行底边”定滚动量——v3 滚到预算卡片后，第 6 行被拦腰切在底边，现改为行间干净断开。
// 截图前要点控件，确认交互真工作。跑法：xvfb-run -a -s "-screen 0 1280x720x24" node tools/shots.mjs
// 需先在 app/ 起：python3 -m http.server 8123
import { firefox } from '/home/hatch/workspace/pw-test/node_modules/playwright/index.mjs';

const BASE = 'http://127.0.0.1:8123/index.html';
const OUT = '/home/hatch/workspace/makefun-budget/entry/screenshots/';

const browser = await firefox.launch({
  headless: false,
  firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.software-webgl': true, 'gfx.webrender.software': true },
  env: { ...process.env, LIBGL_ALWAYS_SOFTWARE: '1', GALLIUM_DRIVER: 'llvmpipe', MOZ_DISABLE_CONTENT_SANDBOX: '1' },
});
const errors = [];

async function shot(name, width, height, view, interact, scrollFn) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => errors.push(name + ' pageerror: ' + String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(name + ' console: ' + m.text()); });
  await page.goto(BASE + '#/' + view, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(1200);
  if (interact) await interact(page);
  if (scrollFn) {
    await scrollFn(page);
  } else {
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + name, type: 'jpeg', quality: 80 });
  console.log('shot', name, width + 'x' + height);
  await page.close();
}

// 01 封面：总览页，1280x1280 —— 3 张统计卡（含存钱罐）+ 环形图 + 8 条预算条 + 最近记账全入镜
// （实测总览页高约 1210，1280 高正好收进，含页脚）
await shot('01-cover.jpg', 1280, 1280, 'overview');
// 02 记账：填好一笔账的表单（不提交，展示表单状态）+ 明细表（分页后 5 行能收进框内，用 800 高取景）
// 03 工具：把月收入改成 20000，确认两台计算器都算出真实结果
await shot('02-ledger.jpg', 1280, 800, 'ledger', async (page) => {
  await page.fill('#fAmount', '268');
  await page.fill('#fNote', '超市周采购');
  await page.selectOption('#fCat', 'food');
});
// 03 工具：把月收入改成 20000，确认两台计算器都算出真实结果
await shot('03-tools.jpg', 1280, 820, 'tools', async (page) => {
  await page.fill('#inIncome', '20000');
  await page.fill('#inTarget', '120000');
  await page.fill('#inHave', '20000');
  await page.fill('#inMonthly', '5000');
});
// 04 手机：总览 390x844，取景定在“最近记账第 5 行底边”——分类预算执行 8 条全入镜，
// 最近记账前 5 行完整，第 6 行整行留在框外，底边不断在行中间
await shot('04-phone.jpg', 390, 844, 'overview', null, async (page) => {
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#view-overview tbody tr')];
    const fifthBottom = rows[4].getBoundingClientRect().bottom + window.scrollY;
    window.scrollTo(0, fifthBottom - 844);
  });
});

console.log('console errors:', errors.length ? errors : 'none');
await browser.close();
if (errors.length) process.exit(1);
