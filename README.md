# 家计本 · 家庭预算管家

[![make.fun](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![Rank](https://make.fun/badge/best-household-budget-site-20261126-1457/kornztt/household-budget-site/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)
[![Reward](https://make.fun/badge/best-household-budget-site-20261126-1457/kornztt/household-budget-site/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457)

给三口之家用的家庭预算网站，纯静态、零网络请求，打开就能用：

- **月度总览**：收入 / 支出 / 结余大卡片、支出分类环形图、各分类预算执行进度条、最近记账。
- **记账**：新增、编辑、删除收支，分类、金额、日期、备注齐全，数据保存在本机 localStorage，刷新不丢。
- **分类预算**：餐饮、住房、交通、教育、医疗、娱乐、购物、其他八个分类各设定月度上限，超支标红提醒。
- **工具**：50/30/20 预算分配计算器、储蓄目标计算器，输入就实时出结果。
- **报表**：近 6 个月收支柱状图、本月分类明细与占比、平均支出与储蓄率。

预置了一个三口之家 11 月的示例账本（月收入 ¥18,000），所有示例数据都可以改、可以删。手机 390px 下导航横滑、卡片单列、图表不溢出。

本地运行：`python3 -m http.server` 进 `app/` 目录，打开 `index.html` 即可。源码按功能拆在 `app/js/`（`store.js` 数据层、`charts.js` 图表、`calc.js` 计算器、`app.js` 路由与视图），样式在 `app/style.css`。
