/* 家计本计算器：50/30/20 分配与储蓄目标，纯函数，可直接验算 */
'use strict';

/* 50/30/20：月收入按 必需 50% / 想要 30% / 储蓄 20% 分配 */
function calc503020(income) {
  var inc = Math.max(0, Math.round(income) || 0);
  return {
    income: inc,
    need: Math.round(inc * 0.5),
    want: Math.round(inc * 0.3),
    save: Math.round(inc * 0.2),
  };
}

/* 储蓄目标：目标金额、已有存款、每月存入 -> 需要几个月、预计哪月达成 */
function calcSavingsGoal(target, have, monthly) {
  var t = Math.max(0, Math.round(target) || 0);
  var h = Math.max(0, Math.round(have) || 0);
  var m = Math.max(0, Math.round(monthly) || 0);
  var rest = t - h;
  if (rest <= 0) return { target: t, have: h, monthly: m, months: 0, done: true };
  if (m <= 0) return { target: t, have: h, monthly: m, months: null, done: false };
  var months = Math.ceil(rest / m);
  var d = new Date();
  d.setMonth(d.getMonth() + months);
  return {
    target: t,
    have: h,
    monthly: m,
    months: months,
    done: false,
    doneYear: d.getFullYear(),
    doneMonth: d.getMonth() + 1,
  };
}
