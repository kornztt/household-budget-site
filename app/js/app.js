/* 家计本主逻辑：hash 路由 + 五个视图渲染 + 记账增删改 + 预算设定 + 计算器联动 */
'use strict';

var VIEWS = ['overview', 'ledger', 'budget', 'tools', 'report'];
var VIEW_TITLES = {
  overview: '月度总览',
  ledger: '记账',
  budget: '分类预算',
  tools: '预算工具',
  report: '报表与趋势',
};

var editingId = null;      /* 正在编辑的那笔账，null 表示新增模式 */
var ledgerFilter = 'all';  /* 记账筛选：all / expense / income */
var ledgerCat = 'all';     /* 记账分类筛选 */
var ledgerPage = 1;        /* 明细分页：第几页 */
var LEDGER_PAGE_SIZE = 4;  /* 明细每页笔数：4 行正好收进 1280x800 的记账截图 */

function $(id) { return document.getElementById(id); }
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function todayStr() {
  var d = new Date();
  var m = d.getMonth() + 1, day = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
}

function currentView() {
  var h = (window.location.hash || '#/overview').replace(/^#\/?/, '');
  return VIEWS.indexOf(h) >= 0 ? h : 'overview';
}

function showView(name) {
  for (var i = 0; i < VIEWS.length; i++) {
    var sec = $('view-' + VIEWS[i]);
    if (sec) sec.hidden = VIEWS[i] !== name;
  }
  var links = document.querySelectorAll('[data-nav]');
  for (var j = 0; j < links.length; j++) {
    if (links[j].getAttribute('data-nav') === name) links[j].classList.add('active');
    else links[j].classList.remove('active');
  }
  render(name);
  window.scrollTo(0, 0);
}

function render(name) {
  if (name === 'overview') renderOverview();
  else if (name === 'ledger') renderLedger();
  else if (name === 'budget') renderBudget();
  else if (name === 'tools') renderTools();
  else if (name === 'report') renderReport();
}

/* ---------- 总览 ---------- */
function renderOverview() {
  var key = currentMonthKey();
  var t = Store.monthTotals(key);
  var spent = Store.spentByCategory(key);
  var saveRate = t.income > 0 ? Math.round((t.balance / t.income) * 100) : 0;
  var budgetTotal = 0, spentTotal = 0;
  for (var i = 0; i < CATEGORIES.length; i++) {
    budgetTotal += Store.budgets[CATEGORIES[i].id] || 0;
  }
  spentTotal = t.expense;

  var bars = '';
  for (var b = 0; b < CATEGORIES.length; b++) {
    var c = CATEGORIES[b];
    var s = spent[c.id] || 0;
    var bud = Store.budgets[c.id] || 0;
    var pct = bud > 0 ? Math.round((s / bud) * 100) : 0;
    var over = s > bud;
    bars += '<div class="budget-row"><div class="budget-head">' +
      '<span class="b-name">' + c.name + '</span>' +
      '<span class="b-amt' + (over ? ' over' : '') + '">' + fmtMoney(s) + ' / ' + fmtMoney(bud) + '</span>' +
      '<span class="b-pct">' + pct + '%</span></div>' +
      budgetBar(s, bud) +
      (over ? '<div class="budget-flag">已超支 ' + fmtMoney(s - bud) + '，注意控制</div>' : '') +
      '</div>';
  }

  var overNames = [];
  for (var o = 0; o < CATEGORIES.length; o++) {
    if ((spent[CATEGORIES[o].id] || 0) > (Store.budgets[CATEGORIES[o].id] || 0)) overNames.push(CATEGORIES[o].name);
  }
  var overHint = overNames.length > 0
    ? overNames.join('、') + '已超预算，建议从其他分类调剂。<a href="#/budget">去调整预算 →</a>'
    : '各分类都在预算内，继续保持。<a href="#/budget">去调整预算 →</a>';
  var recent = Store.monthTransactions(key).slice().sort(function (a, b) {
    return b.date < a.date ? -1 : (b.date > a.date ? 1 : 0);
  }).slice(0, 6);
  var rows = recent.map(function (tx) {
    var cat = Store.categoryById(tx.category);
    return '<tr><td>' + esc(tx.date.slice(5)) + '</td>' +
      '<td><span class="cat-tag" style="background:' + cat.color + '">' + cat.name + '</span></td>' +
      '<td class="hide-mobile">' + esc(tx.note || '—') + '</td>' +
      '<td class="amt ' + (tx.type === 'income' ? 'in' : 'out') + '">' + fmtSigned(tx.type === 'income' ? tx.amount : -tx.amount) + '</td></tr>';
  }).join('');

  $('view-overview').innerHTML =
    '<h1>' + monthLabel(key) + '家庭预算</h1>' +
    '<p class="sub">三口之家 · 月收入 ' + fmtMoney(t.income) + ' · 本月已记 ' + t.count + ' 笔账，数据保存在本机，随时可改可删。</p>' +
    '<div class="grid3">' +
      '<div class="card stat income"><div class="label">本月收入</div><div class="num">' + fmtMoney(t.income) + '</div><div class="note">工资 ¥15,000 ＋ 副业 ¥3,000</div></div>' +
      '<div class="card stat expense"><div class="label">本月支出</div><div class="num">' + fmtMoney(t.expense) + '</div><div class="note">预算总额 ' + fmtMoney(budgetTotal) + '，已用 ' + Math.round((spentTotal / budgetTotal) * 100) + '%</div></div>' +
      '<div class="card stat balance"><div class="jar-wrap">' + savingsJar(saveRate) +
        '<div class="jar-text"><div class="label">本月结余</div><div class="num">' + fmtMoney(t.balance) + '</div><div class="note">储蓄率 ' + saveRate + '% · 每天存 ¥' + Math.round(t.balance / 30) + '</div></div></div></div>' +
    '</div>' +
    '<div class="grid2">' +
      '<div class="card"><h2>支出去哪了</h2>' + donutChart(spent, t.expense) + '</div>' +
      '<div class="card"><h2>分类预算执行</h2>' + bars +
        '<p class="hint">' + overHint + '</p></div>' +
    '</div>' +
    '<div class="card"><h2>最近记账</h2>' +
      '<table><thead><tr><th>日期</th><th>分类</th><th class="hide-mobile">备注</th><th style="text-align:right">金额</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p class="hint"><a href="#/ledger">去记账页查看全部 ' + t.count + ' 笔 →</a></p></div>';
}

/* ---------- 记账 ---------- */
function categoryOptions(selected) {
  return CATEGORIES.map(function (c) {
    return '<option value="' + c.id + '"' + (c.id === selected ? ' selected' : '') + '>' + c.name + '</option>';
  }).join('');
}

function renderLedger() {
  var key = currentMonthKey();
  var all = Store.monthTransactions(key).slice().sort(function (a, b) {
    return b.date < a.date ? -1 : (b.date > a.date ? 1 : 0);
  });
  var shown = all.filter(function (tx) {
    if (ledgerFilter !== 'all' && tx.type !== ledgerFilter) return false;
    if (ledgerCat !== 'all' && tx.category !== ledgerCat) return false;
    return true;
  });
  var sumOut = 0, sumIn = 0;
  for (var i = 0; i < shown.length; i++) {
    if (shown[i].type === 'income') sumIn += shown[i].amount;
    else sumOut += shown[i].amount;
  }
  var pageCount = Math.max(1, Math.ceil(shown.length / LEDGER_PAGE_SIZE));
  if (ledgerPage > pageCount) ledgerPage = pageCount;
  if (ledgerPage < 1) ledgerPage = 1;
  var pageRows = shown.slice((ledgerPage - 1) * LEDGER_PAGE_SIZE, ledgerPage * LEDGER_PAGE_SIZE);
  var rows = pageRows.map(function (tx) {
    var cat = Store.categoryById(tx.category);
    return '<tr><td>' + esc(tx.date) + '</td>' +
      '<td><span class="cat-tag" style="background:' + cat.color + '">' + cat.name + '</span></td>' +
      '<td class="hide-mobile">' + esc(tx.note || '—') + '</td>' +
      '<td class="amt ' + (tx.type === 'income' ? 'in' : 'out') + '">' + fmtSigned(tx.type === 'income' ? tx.amount : -tx.amount) + '</td>' +
      '<td style="white-space:nowrap"><button class="rowbtn" data-edit="' + tx.id + '">编辑</button> ' +
      '<button class="rowbtn danger" data-del="' + tx.id + '">删除</button></td></tr>';
  }).join('');
  if (!rows) rows = '<tr><td colspan="5" class="empty-note">没有符合条件的账目，换个筛选或记一笔吧。</td></tr>';

  var editing = null;
  if (editingId) {
    for (var e = 0; e < Store.transactions.length; e++) {
      if (Store.transactions[e].id === editingId) editing = Store.transactions[e];
    }
  }

  $('view-ledger').innerHTML =
    '<h1>记账</h1>' +
    '<p class="sub">' + monthLabel(key) + '共 ' + all.length + ' 笔 · 支出 ' + fmtMoney(sumOut) + '，收入 ' + fmtMoney(sumIn) + '（按当前筛选合计）。</p>' +
    '<div class="card"><h2>' + (editing ? '编辑这笔账' : '记一笔') + '</h2>' +
      '<form id="txForm"><div class="form-grid form-grid-4">' +
        '<div class="field"><label for="fDate">日期</label><input id="fDate" type="text" inputmode="numeric" placeholder="2026-11-27" value="' + (editing ? editing.date : todayStr()) + '" required></div>' +
        '<div class="field"><label>类型</label><div class="seg">' +
          '<button type="button" id="segExpense" class="' + ((!editing || editing.type === 'expense') ? 'on-expense' : '') + '">支出</button>' +
          '<button type="button" id="segIncome" class="' + ((editing && editing.type === 'income') ? 'on-income' : '') + '">收入</button>' +
        '</div></div>' +
        '<div class="field"><label for="fCat">分类</label><select id="fCat">' + categoryOptions(editing ? editing.category : 'food') + '</select></div>' +
        '<div class="field"><label for="fAmount">金额（元）</label><input id="fAmount" type="number" min="0" step="0.01" inputmode="decimal" placeholder="例如 268" value="' + (editing ? editing.amount : '') + '" required></div>' +
        '<div class="field full"><label for="fNote">备注</label><input id="fNote" type="text" maxlength="40" placeholder="例如：超市周采购" value="' + (editing ? esc(editing.note) : '') + '"></div>' +
      '</div><div class="form-actions">' +
        '<button class="btn" type="submit">' + (editing ? '保存修改' : '记一笔') + '</button>' +
        (editing ? '<button class="btn ghost" type="button" id="cancelEdit">取消编辑</button>' : '') +
        '<button class="btn ghost" type="button" id="resetData">恢复示例数据</button>' +
        '<span class="form-msg" id="formMsg"></span>' +
      '</div></form></div>' +
    '<div class="card"><h2>本月明细</h2>' +
      '<div class="toolbar">' +
        '<select id="filterType" aria-label="按类型筛选">' +
          '<option value="all"' + (ledgerFilter === 'all' ? ' selected' : '') + '>全部类型</option>' +
          '<option value="expense"' + (ledgerFilter === 'expense' ? ' selected' : '') + '>只看支出</option>' +
          '<option value="income"' + (ledgerFilter === 'income' ? ' selected' : '') + '>只看收入</option>' +
        '</select>' +
        '<select id="filterCat" aria-label="按分类筛选">' +
          '<option value="all">全部分类</option>' + categoryOptions(ledgerCat === 'all' ? '' : ledgerCat) +
        '</select>' +
        '<span class="count">共 ' + shown.length + ' 笔</span>' +
      '</div>' +
      '<table><thead><tr><th>日期</th><th>分类</th><th class="hide-mobile">备注</th><th style="text-align:right">金额</th><th>操作</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="pager"><button class="rowbtn" type="button" id="pgPrev"' + (ledgerPage <= 1 ? ' disabled' : '') + '>上一页</button>' +
      '<span>第 ' + ledgerPage + ' / ' + pageCount + ' 页</span>' +
      '<button class="rowbtn" type="button" id="pgNext"' + (ledgerPage >= pageCount ? ' disabled' : '') + '>下一页</button></div></div>';

  bindLedgerForm(editing);
  $('pgPrev').addEventListener('click', function () { if (ledgerPage > 1) { ledgerPage--; renderLedger(); } });
  $('pgNext').addEventListener('click', function () { if (ledgerPage < pageCount) { ledgerPage++; renderLedger(); } });
  $('filterType').addEventListener('change', function (ev) { ledgerFilter = ev.target.value; ledgerPage = 1; renderLedger(); });
  $('filterCat').addEventListener('change', function (ev) { ledgerCat = ev.target.value; ledgerPage = 1; renderLedger(); });
  var dels = document.querySelectorAll('[data-del]');
  for (var d = 0; d < dels.length; d++) {
    dels[d].addEventListener('click', function (ev) {
      Store.deleteTransaction(ev.target.getAttribute('data-del'));
      editingId = null;
      renderLedger();
    });
  }
  var edits = document.querySelectorAll('[data-edit]');
  for (var ed = 0; ed < edits.length; ed++) {
    edits[ed].addEventListener('click', function (ev) {
      editingId = ev.target.getAttribute('data-edit');
      renderLedger();
      window.scrollTo(0, 0);
    });
  }
}

function bindLedgerForm(editing) {
  var type = editing ? editing.type : 'expense';
  var segE = $('segExpense'), segI = $('segIncome');
  function paintSeg() {
    segE.className = type === 'expense' ? 'on-expense' : '';
    segI.className = type === 'income' ? 'on-income' : '';
  }
  segE.addEventListener('click', function () { type = 'expense'; paintSeg(); });
  segI.addEventListener('click', function () { type = 'income'; paintSeg(); });
  var cancel = $('cancelEdit');
  if (cancel) cancel.addEventListener('click', function () { editingId = null; renderLedger(); });
  $('resetData').addEventListener('click', function () {
    Store.resetAll();
    editingId = null;
    ledgerFilter = 'all'; ledgerCat = 'all'; ledgerPage = 1;
    renderLedger();
    $('formMsg').textContent = '已恢复示例数据。';
  });
  $('txForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var amount = parseFloat($('fAmount').value);
    var date = $('fDate').value.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(new Date(date).getTime())) {
      $('formMsg').textContent = '日期请按 2026-11-27 的格式填。';
      return;
    }
    if (!date || !(amount > 0)) {
      $('formMsg').textContent = '请填好日期和大于 0 的金额。';
      return;
    }
    var patch = {
      type: type,
      category: $('fCat').value,
      amount: Math.round(amount * 100) / 100,
      date: date,
      note: $('fNote').value.trim(),
    };
    if (editing) {
      Store.updateTransaction(editing.id, patch);
      editingId = null;
      renderLedger();
      $('formMsg').textContent = '已保存修改。';
    } else {
      Store.addTransaction(patch);
      ledgerPage = 1;
      renderLedger();
      $('formMsg').textContent = '已记一笔 ' + fmtMoney(patch.amount) + '。';
    }
  });
}

/* ---------- 分类预算 ---------- */
function renderBudget() {
  var key = currentMonthKey();
  var spent = Store.spentByCategory(key);
  var totalBudget = 0, totalSpent = 0;
  var cards = CATEGORIES.map(function (c) {
    var bud = Store.budgets[c.id] || 0;
    var s = spent[c.id] || 0;
    totalBudget += bud;
    totalSpent += s;
    var pct = bud > 0 ? Math.round((s / bud) * 100) : 0;
    var over = s > bud;
    var left = bud - s;
    return '<div class="card budget-card"><h3><span class="dot" style="display:inline-block;width:11px;height:11px;border-radius:3px;background:' + c.color + ';margin-right:7px"></span>' + c.name + '</h3>' +
      '<div class="budget-head"><span class="b-amt' + (over ? ' over' : '') + '">' + fmtMoney(s) + ' / ' + fmtMoney(bud) + '</span><span class="b-pct">' + pct + '%</span></div>' +
      budgetBar(s, bud) +
      '<p class="hint">' + (over ? '已超支 ' + fmtMoney(-left) + '，建议下月调高预算或控制开销。' : '还剩 ' + fmtMoney(left) + ' 可用。') + '</p>' +
      '<div class="field"><label for="bud-' + c.id + '">月度预算（元）</label>' +
      '<input id="bud-' + c.id + '" type="number" min="0" step="10" inputmode="numeric" value="' + bud + '" data-budget-for="' + c.id + '"></div></div>';
  }).join('');

  $('view-budget').innerHTML =
    '<h1>分类预算</h1>' +
    '<p class="sub">给每个分类定一个月度上限，花超了会标红提醒。改完点“保存预算”，数字立刻同步到总览和报表。</p>' +
    '<p class="rate-line">预算总额 <b>' + fmtMoney(totalBudget) + '</b> · 本月已花 <b>' + fmtMoney(totalSpent) + '</b> · 剩余 <b>' + fmtMoney(totalBudget - totalSpent) + '</b></p>' +
    '<div class="grid2">' + cards + '</div>' +
    '<div class="form-actions"><button class="btn" id="saveBudgets">保存预算</button><span class="form-msg" id="budgetMsg"></span></div>';

  $('saveBudgets').addEventListener('click', function () {
    var inputs = document.querySelectorAll('[data-budget-for]');
    for (var i = 0; i < inputs.length; i++) {
      var v = parseFloat(inputs[i].value);
      if (!isNaN(v) && v >= 0) Store.setBudget(inputs[i].getAttribute('data-budget-for'), Math.round(v));
    }
    renderBudget();
    $('budgetMsg').textContent = '预算已保存，总览和报表已同步更新。';
  });
}

/* ---------- 工具 ---------- */
function renderTools() {
  $('view-tools').innerHTML =
    '<h1>预算工具</h1>' +
    '<div class="card"><h2>50/30/20 预算分配计算器</h2>' +
      '<p class="sub">必需开销 50% · 想要的东西 30% · 储蓄 20%，输入月收入立刻算出三档金额。</p>' +
      '<div class="field" style="max-width:320px"><label for="inIncome">月收入（元）</label>' +
      '<input id="inIncome" type="number" min="0" step="100" inputmode="numeric" value="18000"></div>' +
      '<div class="tool-result">' +
        '<div class="card stat"><div class="label">必需开销 · 50%</div><div class="num" id="rNeed">—</div><div class="note">房租、吃饭、交通、水电</div></div>' +
        '<div class="card stat"><div class="label">想要支出 · 30%</div><div class="num" id="rWant">—</div><div class="note">聚餐、电影、旅行、爱好</div></div>' +
        '<div class="card stat"><div class="label">储蓄 · 20%</div><div class="num" id="rSave">—</div><div class="note">应急金、目标存款、投资</div></div>' +
      '</div>' +
      '<div class="stackbar" id="stackBar" aria-hidden="true"><i style="width:50%;background:#2e7d4f"></i><i style="width:30%;background:#f5b942"></i><i style="width:20%;background:#2563eb"></i></div>' +
      '<p class="hint" id="ratioHint"></p></div>' +
    '<div class="card"><h2>储蓄目标计算器</h2>' +
      '<p class="sub">想攒一笔钱？填目标金额和每月能存多少，算出几个月达成、哪年哪月到手。</p>' +
      '<div class="form-grid form-grid-4">' +
        '<div class="field"><label for="inTarget">目标金额（元）</label><input id="inTarget" type="number" min="0" step="100" inputmode="numeric" value="60000"></div>' +
        '<div class="field"><label for="inHave">已有存款（元）</label><input id="inHave" type="number" min="0" step="100" inputmode="numeric" value="12000"></div>' +
        '<div class="field"><label for="inMonthly">每月能存（元）</label><input id="inMonthly" type="number" min="0" step="100" inputmode="numeric" value="4000"></div>' +
        '<div class="field"><label>还要攒</label><div class="goal-line" id="goalRest">—</div></div>' +
      '</div>' +
      '<p class="goal-line" id="goalOut">—</p>' +
      '<p class="hint" id="goalHint"></p></div>';

  function update503020() {
    var r = calc503020(parseFloat($('inIncome').value));
    $('rNeed').textContent = fmtMoney(r.need);
    $('rWant').textContent = fmtMoney(r.want);
    $('rSave').textContent = fmtMoney(r.save);
    $('ratioHint').textContent = r.income > 0
      ? '月收入 ' + fmtMoney(r.income) + '：必需 ' + fmtMoney(r.need) + ' ＋ 想要 ' + fmtMoney(r.want) + ' ＋ 储蓄 ' + fmtMoney(r.save) + '，三档加起来正好是月收入。'
      : '先输入月收入。';
  }
  function updateGoal() {
    var r = calcSavingsGoal(parseFloat($('inTarget').value), parseFloat($('inHave').value), parseFloat($('inMonthly').value));
    $('goalRest').textContent = '¥' + String(Math.max(0, r.target - r.have)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    if (r.done) {
      $('goalOut').innerHTML = '<span class="done">目标已达成</span>：已有存款 ' + fmtMoney(r.have) + ' 已达到目标 ' + fmtMoney(r.target) + '，可以开始下一个目标了。';
      $('goalHint').textContent = '目标已达成，每月多存也用不上了，先想想下一个目标吧。';
    } else if (r.months === null) {
      $('goalOut').textContent = '每月存入要大于 0 才能算出时间，先填每月能存多少。';
      $('goalHint').textContent = '';
    } else {
      $('goalOut').innerHTML = '需要 <b>' + r.months + ' 个月</b>，预计 <b>' + r.doneYear + ' 年 ' + r.doneMonth + ' 月</b>达成目标。';
      var monthsPlus = Math.ceil(Math.max(0, r.target - r.have) / (r.monthly + 500));
      var saved = Math.max(0, r.months - monthsPlus);
      $('goalHint').textContent = '按每月存 ' + fmtMoney(r.monthly) + ' 算，' + fmtMoney(r.target) + ' 的目标 ' + r.months + ' 个月达成；每月多存 ¥500，就能提前 ' + saved + ' 个月。';
    }
  }
  $('inIncome').addEventListener('input', update503020);
  $('inTarget').addEventListener('input', updateGoal);
  $('inHave').addEventListener('input', updateGoal);
  $('inMonthly').addEventListener('input', updateGoal);
  update503020();
  updateGoal();
}

/* ---------- 报表 ---------- */
function renderReport() {
  var months = Store.lastSixMonths();
  var key = currentMonthKey();
  var t = Store.monthTotals(key);
  var spent = Store.spentByCategory(key);
  var avgExpense = 0;
  for (var i = 0; i < months.length; i++) avgExpense += months[i].expense;
  avgExpense = Math.round(avgExpense / months.length);
  var best = months[0];
  for (var j = 0; j < months.length; j++) {
    if (months[j].income - months[j].expense > best.income - best.expense) best = months[j];
  }
  var catRows = CATEGORIES.map(function (c) {
    var s = spent[c.id] || 0;
    var share = t.expense > 0 ? Math.round((s / t.expense) * 100) : 0;
    return '<tr><td><span class="cat-tag" style="background:' + c.color + '">' + c.name + '</span></td>' +
      '<td class="amt">' + fmtMoney(s) + '</td><td class="amt">' + share + '%</td>' +
      '<td class="amt">' + fmtMoney(Store.budgets[c.id] || 0) + '</td>' +
      '<td class="amt ' + (s > (Store.budgets[c.id] || 0) ? 'out' : '') + '">' + (s > (Store.budgets[c.id] || 0) ? '超支 ' + fmtMoney(s - (Store.budgets[c.id] || 0)) : '结余 ' + fmtMoney((Store.budgets[c.id] || 0) - s)) + '</td></tr>';
  }).join('');

  $('view-report').innerHTML =
    '<h1>报表与趋势</h1>' +
    '<p class="sub">近 6 个月收支走势与本月分类明细，帮你看清钱花在哪、省在哪。</p>' +
    '<div class="grid3">' +
      '<div class="card stat"><div class="label">近 6 个月平均月支出</div><div class="num">' + fmtMoney(avgExpense) + '</div><div class="note">本月 ' + fmtMoney(t.expense) + '，比平均' + (t.expense <= avgExpense ? '少 ' + fmtMoney(avgExpense - t.expense) : '多 ' + fmtMoney(t.expense - avgExpense)) + '</div></div>' +
      '<div class="card stat"><div class="label">存得最多的一个月</div><div class="num">' + monthLabel(best.key) + '</div><div class="note">结余 ' + fmtMoney(best.income - best.expense) + '</div></div>' +
      '<div class="card stat"><div class="label">本月储蓄率</div><div class="num">' + (t.income > 0 ? Math.round((t.balance / t.income) * 100) : 0) + '%</div><div class="note">结余 ' + fmtMoney(t.balance) + ' / 收入 ' + fmtMoney(t.income) + '</div></div>' +
    '</div>' +
    '<div class="card chart-card"><h2>近 6 个月收支对比</h2>' + barsChart(months) + '</div>' +
    '<div class="card"><h2>本月分类明细</h2>' +
      '<table><thead><tr><th>分类</th><th style="text-align:right">支出</th><th style="text-align:right">占比</th><th style="text-align:right">预算</th><th style="text-align:right">执行情况</th></tr></thead><tbody>' + catRows + '</tbody></table>' +
      '<p class="hint">想改预算去<a href="#/budget">分类预算</a>，想补记账去<a href="#/ledger">记账</a>，改完这里立刻更新。</p></div>';
}

/* ---------- 启动 ---------- */
function boot() {
  Store.load();
  var ym = currentYearMonth();
  $('monthChip').textContent = ym.y + ' 年 ' + ym.m + ' 月';
  showView(currentView());
  window.addEventListener('hashchange', function () { showView(currentView()); });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
