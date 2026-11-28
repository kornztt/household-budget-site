// 家计本截图：真实渲染 4 张，01 报表（封面，1280x1280 全页入镜）/ 02 记账 / 03 工具 / 04 手机总览。
// v3 改动：01 由总览换成报表页（报表此前没入镜；报表视角也与邻居的总览封面区分开）；
// 04 改滚到“分类预算执行”卡片，让 8 条预算条（含娱乐）完整入镜，不再拦腰切断。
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

async function shot(name, width, height, view, interact, scrollSel) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => errors.push(name + ' pageerror: ' + String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(name + ' console: ' + m.text()); });
  await page.goto(BASE + '#/' + view, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(1200);
  if (interact) await interact(page);
  if (scrollSel) {
    // 把指定卡片完整滚进视口（贴住吸顶栏下方），不从页顶硬切
    await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      const topbar = document.querySelector('.topbar').getBoundingClientRect().height;
      const y = el.getBoundingClientRect().top + window.scrollY - topbar - 8;
      window.scrollTo(0, Math.max(0, y));
    }, scrollSel);
  } else {
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + name, type: 'jpeg', quality: 80 });
  console.log('shot', name, width + 'x' + height);
  await page.close();
}

// 01 封面：报表页，1280x1280 —— 3 张统计卡 + 近 6 个月收支柱状图 + 8 行分类明细表全入镜
// （实测报表页高 1404，页脚是样板文字可切；提示行底边在 1277，1280 高正好收进）
await shot('01-cover.jpg', 1280, 1280, 'report');
// 02 记账：填好一笔账的表单（不提交，展示表单状态）+ 明细表（分页后 5 行能收进框内，用 800 高取景）
// 03 工具：把月收入改成 20000，确认两台计算器都算出真实结果
await shot('02-ledger.jpg', 1280, 800, 'ledger', async (page) => {
  await page.fill('#fAmount', '268');
  await page.fill('#fNote', '超市周采购');
  await page.selectOption('#fCat', 'food');
});
// 03 工具：把月收入改成 20000，确认两台计算器都算出真实结果
await shot('03-tools.jpg', 1280, 720, 'tools', async (page) => {
  await page.fill('#inIncome', '20000');
  await page.fill('#inTarget', '120000');
  await page.fill('#inHave', '20000');
  await page.fill('#inMonthly', '5000');
});
// 04 手机：总览 390x844，滚动到“分类预算执行”卡片完整取景（v2 滚到第一张卡片，
// 底边把娱乐预算条拦腰切断；改滚第二张卡片，8 条预算条全入镜）
await shot('04-phone.jpg', 390, 844, 'overview', null, '#view-overview .grid2 .card:nth-child(2)');

console.log('console errors:', errors.length ? errors : 'none');
await browser.close();
if (errors.length) process.exit(1);
