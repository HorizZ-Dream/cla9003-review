/* CLA9003 复习站 — 启动与界面胶水 */
(function () {
  'use strict';
  const App = window.App;

  // 主题：auto → light → dark
  const themeBtn = document.getElementById('btn-theme');
  const themeName = { auto: '跟随系统', light: '浅色', dark: '深色' };
  function paintTheme() {
    App.applyTheme();
    const t = App.store.get('theme', 'auto');
    themeBtn.textContent = t === 'auto' ? '◐' : t === 'light' ? '☀' : '☾';
    themeBtn.title = '主题：' + themeName[t] + '（点击切换）';
  }
  themeBtn.addEventListener('click', () => {
    const order = ['auto', 'light', 'dark'];
    const cur = App.store.get('theme', 'auto');
    App.store.set('theme', order[(order.indexOf(cur) + 1) % order.length]);
    paintTheme();
  });
  paintTheme();

  // 语言（只影响讲义内容，界面保持中文）
  const langBtn = document.getElementById('btn-lang');
  if (langBtn) {
    langBtn.addEventListener('click', () => App.cycleLang());
    App.applyLang();
  }

  // 搜索
  document.getElementById('btn-search').addEventListener('click', () => App.openSearch());

  // 移动端抽屉
  const drawerBtn = document.getElementById('btn-drawer');
  drawerBtn.addEventListener('click', () => {
    const open = document.body.classList.toggle('drawer-open');
    drawerBtn.setAttribute('aria-expanded', String(open));
  });
  App.$$('.nav a').forEach(a => a.addEventListener('click', () => {
    document.body.classList.remove('drawer-open');
    drawerBtn.setAttribute('aria-expanded', 'false');
  }));
  window.addEventListener('hashchange', () => document.body.classList.remove('drawer-open'));

  // 搜索索引 + 启动
  App.ui.buildSearch();
  App.start();

  // 首次访问提示
  if (!App.store.get('visited')) {
    App.store.set('visited', Date.now());
    setTimeout(() => App.toast(App.trText('快捷键：按 / 或 Ctrl+K 可随时搜框架、术语和真题')), 900);
  }
})();