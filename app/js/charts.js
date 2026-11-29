/* 家计本图表：手写 SVG 环形图与柱状图，不依赖任何库 */
'use strict';

/* 分类支出环形图：圆环分段 + 中央合计 + 右侧图例（金额与占比） */
function donutChart(spent, total) {
  var size = 220, r = 88, cx = 110, cy = 110;
  var circ = 2 * Math.PI * r;
  var offset = 0;
  var parts = [];
  var legend = [];
  var shown = 0;
  for (var i = 0; i < CATEGORIES.length; i++) {
    var c = CATEGORIES[i];
    var v = spent[c.id] || 0;
    if (v <= 0 || total <= 0) continue;
    shown++;
    var frac = v / total;
    var len = frac * circ;
    /* 每段之间留 2px 间隙，太小的段至少画 1px 让人看得见 */
    var draw = Math.max(len - 2, 1);
    parts.push(
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + c.color +
      '" stroke-width="30" stroke-dasharray="' + draw.toFixed(1) + ' ' + (circ - draw).toFixed(1) +
      '" stroke-dashoffset="' + (-offset).toFixed(1) + '" />'
    );
    offset += len;
    legend.push(
      '<li><span class="dot" style="background:' + c.color + '"></span>' +
      '<span class="lg-name">' + c.name + '</span>' +
      '<span class="lg-amt">' + fmtMoney(v) + '</span>' +
      '<span class="lg-pct">' + Math.round(frac * 100) + '%</span></li>'
    );
  }
  if (shown === 0) {
    return '<p class="empty-note">本月还没有支出记录，去记一笔吧。</p>';
  }
  var svg =
    '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="本月支出分类环形图">' +
    '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#ece7d6" stroke-width="30" />' +
    parts.join('') +
    '<text x="' + cx + '" y="' + (cy - 8) + '" text-anchor="middle" font-size="13" fill="#6b756e">本月支出</text>' +
    '<text x="' + cx + '" y="' + (cy + 18) + '" text-anchor="middle" font-size="21" font-weight="700" fill="#22302a">' + fmtMoney(total) + '</text>' +
    '</svg>';
  return '<div class="donut-wrap">' + svg + '<ul class="legend">' + legend.join('') + '</ul></div>';
}

/* 近 6 个月收支柱状图：每月收入（绿）与支出（红）并排，柱顶标金额 */
function barsChart(months) {
  var W = 640, H = 300, padL = 46, padB = 30, padT = 30;
  var maxV = 0;
  for (var i = 0; i < months.length; i++) {
    maxV = Math.max(maxV, months[i].income, months[i].expense);
  }
  maxV = Math.ceil(maxV / 5000) * 5000;
  var plotH = H - padT - padB;
  var plotW = W - padL - 12;
  var slot = plotW / months.length;
  var barW = Math.min(30, (slot - 14) / 2);
  var out = [];
  out.push('<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="近 6 个月收支柱状图">');
  /* 横向网格线 + Y 轴刻度 */
  for (var g = 0; g <= 4; g++) {
    var y = padT + plotH - (plotH * g) / 4;
    var val = Math.round((maxV * g) / 4);
    out.push('<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - 12) + '" y2="' + y.toFixed(1) + '" stroke="#e3dcc9" stroke-width="1" />');
    out.push('<text x="' + (padL - 6) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="11" fill="#6b756e">' + (val / 1000) + 'k</text>');
  }
  for (var m = 0; m < months.length; m++) {
    var mo = months[m];
    var cx0 = padL + slot * m + slot / 2;
    var inH = (mo.income / maxV) * plotH;
    var exH = (mo.expense / maxV) * plotH;
    var base = padT + plotH;
    out.push('<rect x="' + (cx0 - barW - 2).toFixed(1) + '" y="' + (base - inH).toFixed(1) + '" width="' + barW + '" height="' + inH.toFixed(1) + '" rx="3" fill="#2e7d4f" />');
    out.push('<rect x="' + (cx0 + 2).toFixed(1) + '" y="' + (base - exH).toFixed(1) + '" width="' + barW + '" height="' + exH.toFixed(1) + '" rx="3" fill="#c0392b" />');
    out.push('<text x="' + (cx0 - barW / 2 - 2).toFixed(1) + '" y="' + (base - inH - 5).toFixed(1) + '" text-anchor="middle" font-size="10.5" fill="#1f5c39">' + (mo.income / 1000).toFixed(1) + 'k</text>');
    out.push('<text x="' + (cx0 + barW / 2 + 2).toFixed(1) + '" y="' + (base - exH - 5).toFixed(1) + '" text-anchor="middle" font-size="10.5" fill="#c0392b">' + (mo.expense / 1000).toFixed(1) + 'k</text>');
    out.push('<text x="' + cx0.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="12" fill="#22302a">' + monthLabel(mo.key) + '</text>');
  }
  out.push('</svg>');
  out.push('<div class="chart-legend"><span><i style="background:#2e7d4f"></i>收入</span><span><i style="background:#c0392b"></i>支出</span><span>单位：元，k = 千元</span></div>');
  return out.join('');
}

/* 预算执行进度条：超支变红、用了八成以上变琥珀 */
function budgetBar(spent, budget) {
  var pct = budget > 0 ? Math.round((spent / budget) * 100) : 0;
  var cls = spent > budget ? 'bar over' : (pct >= 80 ? 'bar warn' : 'bar');
  var width = Math.min(pct, 100);
  return '<div class="' + cls + '" role="img" aria-label="已用 ' + pct + '%"><i style="width:' + width + '%"></i></div>';
}

/* 存钱罐：本月结余装进罐子，水位 = 储蓄率，罐口三枚金币。
   这是全站唯一的 Signature 细节：换个产品名，这只罐子就不成立。 */
function savingsJar(rate) {
  var W = 72, H = 106;
  var r = Math.max(4, Math.min(96, rate));
  var bodyTop = 18, bodyBottom = 98, bodyH = bodyBottom - bodyTop;
  var fillH = bodyH * r / 100;
  var fillTop = bodyBottom - fillH;
  var coinY = Math.max(26, fillTop - 4);
  return '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="存钱罐，储蓄率 ' + rate + '%">' +
    '<defs><clipPath id="jarClip"><rect x="10" y="' + bodyTop + '" width="52" height="' + bodyH + '" rx="12" /></clipPath></defs>' +
    '<rect x="6" y="6" width="60" height="11" rx="5" fill="#f5b942" stroke="#1f5c39" stroke-width="2.5" />' +
    '<g clip-path="url(#jarClip)"><rect x="10" y="' + fillTop.toFixed(1) + '" width="52" height="' + fillH.toFixed(1) + '" fill="#2e7d4f" /></g>' +
    '<rect x="10" y="' + bodyTop + '" width="52" height="' + bodyH + '" rx="12" fill="none" stroke="#1f5c39" stroke-width="3" />' +
    '<circle cx="26" cy="' + coinY.toFixed(1) + '" r="7.5" fill="#f5b942" stroke="#b96a00" stroke-width="2" />' +
    '<circle cx="42" cy="' + (coinY - 5).toFixed(1) + '" r="7.5" fill="#f5b942" stroke="#b96a00" stroke-width="2" />' +
    '<circle cx="54" cy="' + (coinY + 1).toFixed(1) + '" r="6" fill="#f5b942" stroke="#b96a00" stroke-width="2" />' +
    '</svg>';
}
