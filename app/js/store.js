/* 家计本数据层：分类、示例账本、localStorage 持久化（带内存兜底） */
'use strict';

/* 八个支出分类：名字、配色、默认月度预算（元） */
var CATEGORIES = [
  { id: 'food',      name: '餐饮', color: '#2e7d4f', budget: 2500 },
  { id: 'housing',   name: '住房', color: '#2563eb', budget: 3500 },
  { id: 'transport', name: '交通', color: '#d97706', budget: 800 },
  { id: 'education', name: '教育', color: '#7c3aed', budget: 1200 },
  { id: 'health',    name: '医疗', color: '#db2777', budget: 600 },
  { id: 'fun',       name: '娱乐', color: '#0891b2', budget: 800 },
  { id: 'shopping',  name: '购物', color: '#dc2626', budget: 1500 },
  { id: 'other',     name: '其他', color: '#64748b', budget: 600 },
];

var TX_KEY = 'jiaji-transactions-v1';
var BUDGET_KEY = 'jiaji-budgets-v1';

/* 当月日期：用今天所在的年月拼示例账本，打开永远是“本月” */
function currentYearMonth() {
  var now = new Date();
  return { y: now.getFullYear(), m: now.getMonth() + 1 };
}
function monthKeyOf(y, m) {
  return y + '-' + (m < 10 ? '0' + m : '' + m);
}
function currentMonthKey() {
  var ym = currentYearMonth();
  return monthKeyOf(ym.y, ym.m);
}
function monthLabel(key) {
  var parts = key.split('-');
  return Number(parts[1]) + '月';
}
function dateOf(day) {
  var ym = currentYearMonth();
  var dd = day < 10 ? '0' + day : '' + day;
  return monthKeyOf(ym.y, ym.m) + '-' + dd;
}

/* 示例账本：三口之家，月收入 18000 元（工资 15000 + 副业 3000） */
function seedTransactions() {
  var rows = [
    ['expense', 'food', 86, 1, '早市买菜'],
    ['expense', 'housing', 3500, 2, '月房租'],
    ['expense', 'food', 312, 3, '超市周采购'],
    ['expense', 'transport', 100, 4, '地铁卡充值'],
    ['expense', 'shopping', 1280, 5, '孩子冬装两件'],
    ['income', 'other', 15000, 5, '工资到账'],
    ['expense', 'food', 38, 6, '午餐外卖'],
    ['expense', 'education', 600, 7, '孩子兴趣班月费'],
    ['expense', 'other', 98, 8, '话费充值'],
    ['expense', 'food', 268, 8, '周末家庭聚餐'],
    ['expense', 'health', 86, 9, '药房买感冒药'],
    ['expense', 'transport', 56, 10, '雨天打车'],
    ['expense', 'food', 356, 11, '超市周采购'],
    ['expense', 'fun', 118, 12, '电影票两张'],
    ['expense', 'shopping', 214, 13, '日用品补货'],
    ['expense', 'food', 42, 14, '午餐外卖'],
    ['income', 'other', 3000, 15, '副业稿费'],
    ['expense', 'shopping', 1480, 15, '双十一尾款'],
    ['expense', 'education', 128, 16, '儿童绘本三本'],
    ['expense', 'food', 94, 17, '早市买菜'],
    ['expense', 'transport', 280, 18, '汽车加油'],
    ['expense', 'health', 320, 19, '全家体检'],
    ['expense', 'food', 286, 20, '周末火锅'],
    ['expense', 'education', 199, 21, '线上课程'],
    ['expense', 'fun', 260, 22, '游乐场门票'],
    ['expense', 'food', 388, 23, '超市周采购'],
    ['expense', 'transport', 100, 24, '地铁卡充值'],
    ['expense', 'food', 36, 25, '午餐外卖'],
    ['expense', 'other', 342, 26, '水电燃气费'],
  ];
  var out = [];
  var n = 0;
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    n++;
    out.push({
      id: 'seed-' + n,
      type: r[0],
      category: r[1],
      amount: r[2],
      date: dateOf(r[3]),
      note: r[4],
    });
  }
  return out;
}

/* 近 6 个月里、本月之前的 5 个月收支汇总（示例账本的历史月） */
function seedHistory() {
  var ym = currentYearMonth();
  var months = [];
  for (var back = 5; back >= 1; back--) {
    var d = new Date(ym.y, ym.m - 1 - back, 1);
    months.push({ key: monthKeyOf(d.getFullYear(), d.getMonth() + 1), income: 0, expense: 0 });
  }
  var incomes = [17800, 18200, 18000, 18500, 18000];
  var expenses = [11240, 12890, 10980, 12450, 11870];
  for (var i = 0; i < months.length; i++) {
    months[i].income = incomes[i];
    months[i].expense = expenses[i];
  }
  return months;
}

function defaultBudgets() {
  var b = {};
  for (var i = 0; i < CATEGORIES.length; i++) b[CATEGORIES[i].id] = CATEGORIES[i].budget;
  return b;
}

/* ---- 持久化：localStorage 不可用时退到内存，刷新不丢是目标，丢了也不崩 ---- */
var memoryFallback = { tx: null, budgets: null };
function storageGet(key) {
  try { return window.localStorage.getItem(key); } catch (e) { return null; }
}
function storageSet(key, value) {
  try { window.localStorage.setItem(key, value); return true; }
  catch (e) { return false; }
}

var Store = {
  transactions: null,
  budgets: null,

  load: function () {
    var rawTx = storageGet(TX_KEY);
    if (rawTx) {
      try { this.transactions = JSON.parse(rawTx); }
      catch (e) { this.transactions = seedTransactions(); }
    } else if (memoryFallback.tx) {
      this.transactions = memoryFallback.tx;
    } else {
      this.transactions = seedTransactions();
    }
    var rawB = storageGet(BUDGET_KEY);
    if (rawB) {
      try { this.budgets = JSON.parse(rawB); }
      catch (e) { this.budgets = defaultBudgets(); }
    } else if (memoryFallback.budgets) {
      this.budgets = memoryFallback.budgets;
    } else {
      this.budgets = defaultBudgets();
    }
    this.save();
  },

  save: function () {
    var txOk = storageSet(TX_KEY, JSON.stringify(this.transactions));
    var bOk = storageSet(BUDGET_KEY, JSON.stringify(this.budgets));
    if (!txOk) memoryFallback.tx = this.transactions;
    if (!bOk) memoryFallback.budgets = this.budgets;
  },

  resetAll: function () {
    this.transactions = seedTransactions();
    this.budgets = defaultBudgets();
    this.save();
  },

  categoryById: function (id) {
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].id === id) return CATEGORIES[i];
    }
    return CATEGORIES[CATEGORIES.length - 1];
  },

  monthTransactions: function (key) {
    return this.transactions.filter(function (t) { return t.date.slice(0, 7) === key; });
  },

  monthTotals: function (key) {
    var income = 0, expense = 0;
    var rows = this.monthTransactions(key);
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].type === 'income') income += rows[i].amount;
      else expense += rows[i].amount;
    }
    return { income: income, expense: expense, balance: income - expense, count: rows.length };
  },

  spentByCategory: function (key) {
    var spent = {};
    for (var i = 0; i < CATEGORIES.length; i++) spent[CATEGORIES[i].id] = 0;
    var rows = this.monthTransactions(key);
    for (var j = 0; j < rows.length; j++) {
      if (rows[j].type === 'expense' && spent.hasOwnProperty(rows[j].category)) {
        spent[rows[j].category] += rows[j].amount;
      }
    }
    return spent;
  },

  addTransaction: function (tx) {
    tx.id = 'tx-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 10000);
    this.transactions.push(tx);
    this.save();
    return tx;
  },

  updateTransaction: function (id, patch) {
    for (var i = 0; i < this.transactions.length; i++) {
      if (this.transactions[i].id === id) {
        for (var k in patch) this.transactions[i][k] = patch[k];
        this.save();
        return true;
      }
    }
    return false;
  },

  deleteTransaction: function (id) {
    for (var i = 0; i < this.transactions.length; i++) {
      if (this.transactions[i].id === id) {
        this.transactions.splice(i, 1);
        this.save();
        return true;
      }
    }
    return false;
  },

  setBudget: function (catId, amount) {
    this.budgets[catId] = amount;
    this.save();
  },

  /* 近 6 个月：5 个历史月 + 本月实时数 */
  lastSixMonths: function () {
    var hist = seedHistory();
    var cur = currentMonthKey();
    var t = this.monthTotals(cur);
    hist.push({ key: cur, income: t.income, expense: t.expense });
    return hist;
  },
};

/* 金额格式化：¥12,486 */
function fmtMoney(n) {
  var v = Math.round(n);
  return '¥' + String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
function fmtSigned(n) {
  return (n < 0 ? '-¥' : '+¥') + String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
