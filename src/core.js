/* CLA9003 复习网页 — core.js：DOM 工具、文本/框架渲染、存储、路由、搜索、弹窗。
 * 公开 API 见 work/src/API.md。依赖：全局 S（stats.js）、window.DATA（构建时注入）、可选 window.katex。
 */
(function () {
  'use strict';
  const App = (window.App = window.App || {});
  App.views = {};
  App.searchItems = [];

  /* ---------------- DOM ---------------- */
  const esc = (App.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  App.$ = (sel, root = document) => root.querySelector(sel);
  App.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  /** h('div', {class:'card', onclick: fn, html:'<b>x</b>'}, child, 'text', [more]) */
  const h = (App.h = function (tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const k of Object.keys(attrs)) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'value' && (tag === 'input' || tag === 'textarea' || tag === 'select')) el.value = v;
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    for (const c of kids.flat(Infinity)) {
      if (c == null || c === false) continue;
      if (c instanceof Node) el.append(c);
      else el.append(document.createTextNode(App.trText ? String(App.trText(String(c))) : String(c)));
    }
    return el;
  });
  /** 把 HTML 字符串变成节点 */
  App.frag = html => { const t = document.createElement('template'); t.innerHTML = html; return t.content; };

  /* ---------------- 公式与轻量 Markdown ---------------- */
  const texCache = new Map();
  App.hasKatex = () => typeof window.katex !== 'undefined';
  App.tex = function (tex, display = false) {
    const key = (display ? 'D|' : 'I|') + tex;
    if (texCache.has(key)) return texCache.get(key);
    let out;
    if (App.hasKatex()) {
      try {
        out = window.katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore', trust: false, output: 'html' });
      } catch (e) {
        out = `<code class="tex-fallback" title="公式渲染失败">${esc(tex)}</code>`;
      }
    } else {
      out = `<code class="tex-fallback">${esc(tex)}</code>`;
    }
    texCache.set(key, out);
    return out;
  };
  function inlineFmt(t) {
    t = esc(t);
    t = t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
    const isEn = App.lang === 'en';
    t = t.replace(/【AI ?补充】/g, `<span class="badge ai" title="${isEn ? 'Extra exam note beyond the paper' : '原卷之外的备考要点'}">${isEn ? 'Extra note' : '考前补充'}</span>`);
    t = t.replace(/【AI ?建议】/g, `<span class="badge ai" title="${isEn ? 'Study tip' : '备考提示'}">${isEn ? 'Exam tip' : '备考提示'}</span>`);
    t = t.replace(/【AI ?推断】/g, `<span class="badge ai" title="${isEn ? 'Derived note' : '推算说明'}">${isEn ? 'Worked note' : '推算说明'}</span>`);
    return t;
  }
  /** 文本 → HTML：转义 + $…$ / $$…$$ 公式 + **粗体** + `代码` + 【AI 补充】徽章 */
  App.md = function (s) {
    if (s == null) return '';
    s = String(s);
    const re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g;
    let m, last = 0, out = '';
    while ((m = re.exec(s))) {
      out += inlineFmt(s.slice(last, m.index));
      out += m[1] != null ? App.tex(m[1], true) : App.tex(m[2], false);
      last = re.lastIndex;
    }
    return out + inlineFmt(s.slice(last));
  };
  /** UI 文案：先查语言词表，再走 md */
  App.tmd = s => App.md(App.trText ? App.trText(s) : s);
  /** 去掉公式定界符、粗体等，得到可搜索的纯文本 */
  App.plain = s => String(s == null ? '' : s).replace(/\$\$?([^$]*)\$\$?/g, ' $1 ').replace(/\\[a-zA-Z]+/g, ' ').replace(/[{}_^*`]/g, ' ').replace(/\s+/g, ' ').trim();
  /** 创建一个渲染了 md 的元素 */
  App.mdEl = (tag, s, cls) => h(tag, { class: cls, html: App.bmd ? App.bmd(s) : App.md(s) });

  /* ---------------- 存储（localStorage，失败则退回内存） ---------------- */
  const KEY = 'cla9003-review-v1'; // 换科目时改这里（或保留，互不影响）
  let state = {};
  let storageOk = true;
  try { state = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { storageOk = false; state = {}; }
  let saveTimer = null;
  function persist() {
    if (!storageOk) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { storageOk = false; App.toast && App.toast('浏览器不允许保存进度（隐私模式？），本次进度只在这一页有效', 'warn'); } }, 150);
  }
  App.store = {
    ok: () => storageOk,
    get(k, def) { return k in state ? state[k] : def; },
    set(k, v) { state[k] = v; persist(); App.emit('store', k); return v; },
    /** 取出对象（不存在则创建），fn 修改后自动保存 */
    update(k, fn, def = {}) { const cur = k in state ? state[k] : (typeof def === 'function' ? def() : JSON.parse(JSON.stringify(def))); const r = fn(cur); state[k] = r === undefined ? cur : r; persist(); App.emit('store', k); return state[k]; },
    all: () => state,
    replaceAll(obj) { state = obj || {}; persist(); App.emit('store', '*'); },
    reset() { state = {}; try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } App.emit('store', '*'); },
  };

  /* ---------------- 事件 ---------------- */
  const listeners = {};
  App.on = (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); };
  App.emit = (ev, data) => (listeners[ev] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(e); } });

  /* ---------------- 路由：#/view/arg?x=1 ---------------- */
  App.parseHash = () => {
    const raw = decodeURIComponent((location.hash || '#/').slice(1));
    const [path, qs] = raw.split('?');
    const parts = path.split('/').filter(Boolean);
    const query = {};
    (qs || '').split('&').filter(Boolean).forEach(p => { const [k, v] = p.split('='); query[k] = v == null ? '' : v; });
    return { view: parts[0] || 'home', args: parts.slice(1), query };
  };
  App.go = hash => { if (location.hash === hash) App.render(); else location.hash = hash; };
  App.cleanups = [];
  App.onLeave = fn => App.cleanups.push(fn);
  App.render = function () {
    App.cleanups.splice(0).forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
    const { view, args, query } = App.parseHash();
    const root = App.$('#view');
    const fn = App.views[view] || App.views.home;
    root.innerHTML = '';
    let el;
    try { el = fn(args, query); } catch (e) {
      console.error(e);
      el = h('div', { class: 'page' }, h('div', { class: 'callout bad' }, '这个页面出错了：' + e.message));
    }
    if (el) root.append(el);
    App.$$('.nav a').forEach(a => a.classList.toggle('active', a.dataset.view === (App.views[view] ? view : 'home')));
    document.body.classList.remove('drawer-open');
    const target = query.at ? document.getElementById(query.at) : null;
    if (target) { target.scrollIntoView({ block: 'start' }); target.classList.add('flash'); setTimeout(() => target.classList.remove('flash'), 1600); }
    else if (!query.keep) window.scrollTo(0, 0);
    App.emit('rendered', view);
  };

  /* ---------------- 提示、弹窗、复制、下载 ---------------- */
  App.toast = function (msg, kind = 'info') {
    let box = App.$('#toasts');
    if (!box) { box = h('div', { id: 'toasts', 'aria-live': 'polite' }); document.body.append(box); }
    const t = h('div', { class: 'toast ' + kind }, msg);
    box.append(t);
    setTimeout(() => t.classList.add('out'), 2600);
    setTimeout(() => t.remove(), 3100);
  };
  /** App.modal({title, body: Node|string(md), actions:[{label, cls, onclick, close=true}], wide}) → {close} */
  App.modal = function ({ title, body, actions = [{ label: '关闭' }], wide = false, onclose }) {
    const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); onclose && onclose(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    const bodyEl = body instanceof Node ? body : h('div', { html: App.bmd ? App.bmd(body || '') : App.md(body || '') });
    const wrap = h('div', { class: 'modal-wrap', onclick: e => { if (e.target === wrap) close(); } },
      h('div', { class: 'modal' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title || '对话框' },
        title ? h('div', { class: 'modal-head' }, h('h3', null, title), h('button', { class: 'icon-btn', 'aria-label': '关闭', onclick: close }, '×')) : null,
        h('div', { class: 'modal-body' }, bodyEl),
        actions.length ? h('div', { class: 'btn-row end' }, actions.map(a => h('button', { class: 'btn ' + (a.cls || ''), onclick: () => { const keep = a.onclick && a.onclick() === false; if (a.close !== false && !keep) close(); } }, a.label))) : null));
    document.body.append(wrap);
    document.addEventListener('keydown', onKey);
    const first = wrap.querySelector('input,textarea,select,button.btn');
    first && first.focus();
    return { close, el: wrap };
  };
  App.confirm = (msg, onYes, yesLabel = '确定') => App.modal({ title: '请确认', body: msg, actions: [{ label: '取消', cls: 'ghost' }, { label: yesLabel, cls: 'danger', onclick: onYes }] });
  App.copy = async function (text) {
    try { await navigator.clipboard.writeText(text); App.toast('已复制'); }
    catch (e) {
      const ta = h('textarea', { style: { position: 'fixed', left: '-9999px' } }); ta.value = text; document.body.append(ta); ta.select();
      try { document.execCommand('copy'); App.toast('已复制'); } catch (e2) { App.toast('复制失败，请手动选择文字', 'warn'); }
      ta.remove();
    }
  };
  App.download = function (filename, text, type = 'application/json') {
    const blob = new Blob([text], { type });
    const a = h('a', { href: URL.createObjectURL(blob), download: filename });
    document.body.append(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };

  /* ---------------- 表单小件 ---------------- */
  /** 解析一串数字（逗号/空格/换行/分号/制表符分隔），返回 {nums, bad:[无法识别的片段]} */
  App.parseNums = function (str) {
    const toks = String(str || '').replace(/[，、；]/g, ',').split(/[\s,;]+/).filter(Boolean);
    const nums = [], bad = [];
    toks.forEach(t => { const v = Number(t.replace(/％$/, '').replace(/%$/, '')); if (isFinite(v)) nums.push(t.endsWith('%') || t.endsWith('％') ? v / 100 : v); else bad.push(t); });
    return { nums, bad };
  };
  let uid = 0;
  App.uid = (p = 'id') => `${p}-${++uid}`;
  /** 带标签的输入框：App.field('样本量 n', {type:'number', value:25, id:'ci-n', step:1, min:1, hint:'…'}) → {wrap, input} */
  App.field = function (label, opts = {}) {
    const id = opts.id || App.uid('f');
    const tag = opts.textarea ? 'textarea' : opts.options ? 'select' : 'input';
    const attrs = { id, class: 'input' + (opts.cls ? ' ' + opts.cls : ''), placeholder: opts.placeholder && App.trText ? App.trText(opts.placeholder) : opts.placeholder, oninput: opts.oninput, onchange: opts.onchange };
    if (tag === 'input') { attrs.type = opts.type || 'text'; if (opts.type === 'number') { attrs.step = opts.step ?? 'any'; attrs.inputmode = 'decimal'; } if (opts.min != null) attrs.min = opts.min; if (opts.max != null) attrs.max = opts.max; }
    if (tag === 'textarea') attrs.rows = opts.rows || 3;
    const input = h(tag, attrs, opts.options ? opts.options.map(o => h('option', { value: o.value ?? o, selected: (o.value ?? o) === opts.value ? true : null }, o.label ?? o)) : null);
    if (opts.value != null && tag !== 'select') input.value = opts.value;
    const wrap = h('label', { class: 'field' + (opts.wide ? ' wide' : ''), for: id }, h('span', { class: 'field-label', html: App.tmd(label) }), input, opts.hint ? h('span', { class: 'field-hint', html: App.tmd(opts.hint) }) : null);
    return { wrap, input };
  };
  /** 分段选择：App.seg([{value,label}], current, onChange) */
  App.seg = function (items, current, onChange, name) {
    const box = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': name || '选项' });
    items.forEach(it => {
      const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(it.value === current), class: it.value === current ? 'on' : '', html: App.tmd(it.label),
        onclick: () => { box.querySelectorAll('button').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-checked', 'false'); }); b.classList.add('on'); b.setAttribute('aria-checked', 'true'); onChange(it.value); } });
      box.append(b);
    });
    return box;
  };
  /** 标签页：App.tabs([{id,label,render:()=>Node}], storeKey) */
  App.tabs = function (tabs, storeKey, initial) {
    const cur = initial || (storeKey && App.store.get('tab:' + storeKey)) || tabs[0].id;
    const bar = h('div', { class: 'tabbar', role: 'tablist' });
    const body = h('div', { class: 'tabbody' });
    const show = id => {
      const t = tabs.find(x => x.id === id) || tabs[0];
      bar.querySelectorAll('button').forEach(b => { const on = b.dataset.id === t.id; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
      body.innerHTML = '';
      body.append(t.render());
      if (storeKey) App.store.set('tab:' + storeKey, t.id);
    };
    tabs.forEach(t => bar.append(h('button', { type: 'button', role: 'tab', 'data-id': t.id, onclick: () => show(t.id), html: App.tmd(t.label) })));
    const wrap = h('div', { class: 'tabs' }, h('div', { class: 'scroll-x' }, bar), body);
    show(cur);
    wrap.show = show;
    return wrap;
  };
  /** 结果的键值格：App.kv([['均值', '12.3'], ['$s$', '2.1']]) */
  App.kv = rows => h('div', { class: 'kv' }, rows.filter(Boolean).map(([k, v, cls]) => h('div', { class: 'kv-row' + (cls ? ' ' + cls : '') }, h('span', { html: App.tmd(k) }), h('b', { html: App.tmd(String(v)) }))));
  /** 步骤列表：App.steps(['$z=\\frac{…}{…}$', …]) */
  App.steps = (arr, title = '解题步骤') => h('div', { class: 'steps-box' }, title ? h('div', { class: 'steps-title' }, App.trText ? App.trText(title) : title) : null, h('ol', { class: 'steps' }, arr.filter(Boolean).map(s => h('li', { html: App.bmd ? App.bmd(s) : App.md(s) }))));
  App.callout = (kind, md) => h('div', { class: 'callout ' + kind, html: App.bmd ? App.bmd(md) : App.md(md) });

  /* ---------------- 主题 / 字号 ---------------- */
  App.applyTheme = function () {
    const t = App.store.get('theme', 'auto');
    if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
    document.documentElement.style.setProperty('--fs', (App.store.get('fontScale', 1) * 16) + 'px');
  };

  /* ---------------- 课程常量 ---------------- */
  App.TOPICS = [
    { id: 'innovation', zh: '创新类型与来源', en: 'Innovation types and sources', lecs: [3, 5, 6, 7] },
    { id: 'npd', zh: '新产品开发流程与团队', en: 'NPD process and teams', lecs: [1, 2, 3, 5, 7] },
    { id: 'creativity', zh: '创造力与组织', en: 'Creativity and organisation', lecs: [2, 3, 7] },
    { id: 'sit', zh: '系统创新思维（SIT）', en: 'Systematic Inventive Thinking (SIT)', lecs: [1, 2, 4, 5, 6, 7] },
    { id: 'concept', zh: '概念评估与筛选', en: 'Concept evaluation and screening', lecs: [2, 4, 6, 7] },
    { id: 'design', zh: '产品设计与开发', en: 'Product design and development', lecs: [1, 3, 4, 5, 6] },
    { id: 'diffusion', zh: '创新采用与扩散', en: 'Adoption and diffusion', lecs: [1] },
    { id: 'business', zh: '商业模式、开放式创新与知识产权', en: 'Business models, open innovation and IP', lecs: [1, 2, 3, 4, 5, 6, 7] },
  ];
  App.topicName = id => {
    const d = window.DATA && (window.DATA.topics || []).find(t => t.id === id);
    if (d) return App.lang === 'zh' ? ((App.zhTr && App.zhTr(d.title)) || d.titleZh || d.title) : (d.titleEn || d.title);
    const t = App.TOPICS.find(x => x.id === id);
    if (!t) return id;
    return App.lang === 'zh' ? t.zh : t.en;
  };
  App.topicData = id => (window.DATA && (window.DATA.topics || []).find(t => t.id === id)) || null;
  App.lecInfo = lec => (window.DATA && window.DATA.lectures && window.DATA.lectures[lec]) || null;
  /** 是否在本地用 file:// 打开（只有本地才有「原始资料」PDF） */
  App.isLocal = () => location.protocol === 'file:';
  /** 原始资料相对链接：rel = '第1部分/原始教材/xxx.pdf'；网页版没有 PDF，返回 null */
  App.fileHref = (rel, page) => (App.isLocal() ? encodeURI('原始资料/' + rel).replace(/#/g, '%23') + (page ? '#page=' + page : '') : null);
  /** 讲义页码链接 */
  App.lecLink = function (lec, page, label) {
    const info = App.lecInfo(lec);
    const text = label || `L${lec}${page ? ' p.' + page : ''}`;
    if (!info) return h('span', { class: 'ref' }, text);
    const href = App.fileHref(info.file, page);
    if (!href) return h('span', { class: 'ref', title: '页码引用（原始 PDF 仅本地保留）' }, text);
    return h('a', { class: 'ref', href, target: '_blank', rel: 'noopener', title: `打开讲义 ${info.name}${page ? ' 第 ' + page + ' 页' : ''}（需与「原始资料」文件夹放在一起）` }, text);
  };
  App.refLinks = function (refs) {
    if (!refs) return null;
    const list = Array.isArray(refs) ? refs : [refs];
    return h('span', { class: 'refs' }, list.map(r => {
      const p = Array.isArray(r.p) ? r.p[0] : r.p;
      const label = Array.isArray(r.p) ? (r.p[0] === r.p[1] ? `L${r.lec} p.${r.p[0]}` : `L${r.lec} p.${r.p[0]}–${r.p[1]}`) : `L${r.lec} p.${r.p}`;
      return App.lecLink(r.lec, p, label);
    }));
  };

  /* ---------------- 日期 ---------------- */
  App.now = () => new Date();
  App.examDate = () => { const s = App.store.get('examDate', (window.DATA && window.DATA.meta && window.DATA.meta.examDefault) || '2026-12-15T09:00'); const d = new Date(s); return isNaN(d) ? new Date('2026-12-15T09:00') : d; };
  App.dayKey = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  App.countdown = target => {
    const ms = target - App.now();
    if (ms <= 0) return { past: true, d: 0, h: 0, m: 0, ms };
    const m = Math.floor(ms / 60000);
    return { past: false, d: Math.floor(m / 1440), h: Math.floor((m % 1440) / 60), m: m % 60, ms };
  };
  App.weekday = d => '日一二三四五六'[new Date(d).getDay()];

  /* ---------------- 搜索 ---------------- */
  /** App.addSearch({type:'公式', title, text, go:'#/formulas?at=xx'}) */
  App.addSearch = item => { item._hay = (item.title + ' ' + (item.text || '')).toLowerCase(); App.searchItems.push(item); };
  App.search = function (q, limit = 40) {
    q = q.trim().toLowerCase();
    if (!q) return [];
    const words = q.split(/\s+/);
    const scored = [];
    for (const it of App.searchItems) {
      if (!words.every(w => it._hay.includes(w))) continue;
      const t = it.title.toLowerCase();
      let score = t.includes(q) ? 3 : 1;
      if (t.startsWith(q)) score += 2;
      scored.push([score, it]);
    }
    scored.sort((a, b) => b[0] - a[0]);
    return scored.slice(0, limit).map(x => x[1]);
  };
  App.openSearch = function (initial = '') {
    if (App.$('.search-wrap')) return;
    const input = h('input', { class: 'input search-input', type: 'search', placeholder: App.trText ? App.trText('搜索知识点、框架、术语、真题、工具…（例如：SIT、NPD、Sternberg、Scoring）') : '搜索知识点、框架、术语、真题、工具…（例如：SIT、NPD、Sternberg、Scoring）', 'aria-label': '搜索' });
    const list = h('div', { class: 'search-list', role: 'listbox' });
    let items = [], sel = 0;
    const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey, true); };
    const draw = () => {
      items = App.search(input.value);
      list.innerHTML = '';
      if (!input.value.trim()) { list.append(h('div', { class: 'muted pad' }, '输入关键词搜索全站（↑↓ 选择，Enter 直达，Esc 关闭）。')); return; }
      if (!items.length) { list.append(h('div', { class: 'muted pad' }, '没有匹配结果，换个英文缩写或更短的关键词试试。')); return; }
      items.forEach((it, i) => list.append(h('a', { class: 'search-item' + (i === sel ? ' on' : ''), href: it.go, role: 'option', onclick: () => close() },
        h('span', { class: 'badge' }, it.type), h('span', { class: 'search-title', html: App.md((App.pick && App.pick(it.title)) || it.title) }), it.sub ? h('span', { class: 'muted small' }, (App.pick && App.pick(it.sub)) || it.sub) : null)));
    };
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
      else if (e.key === 'Enter' && items[sel]) { e.preventDefault(); const go = items[sel].go; close(); App.go(go); }
    };
    input.addEventListener('input', () => { sel = 0; draw(); });
    const wrap = h('div', { class: 'search-wrap', onclick: e => { if (e.target === wrap) close(); } }, h('div', { class: 'search-box' }, input, list));
    document.body.append(wrap);
    document.addEventListener('keydown', onKey, true);
    input.value = initial; draw(); input.focus();
  };

  /* ---------------- 进度统计（多个页面共用） ---------------- */
  App.sectionState = id => (App.store.get('sections', {})[id] || '');
  App.setSectionState = (id, v) => App.store.update('sections', o => { if (v) o[id] = v; else delete o[id]; });
  /** 记录一次作答：qid, correct(bool), meta{topic} */
  App.recordAnswer = function (qid, correct, meta = {}) {
    App.store.update('answers', o => {
      const r = o[qid] || { n: 0, ok: 0 };
      r.n++; if (correct) r.ok++; r.last = Date.now(); r.lastOk = !!correct; if (meta.topic) r.topic = meta.topic;
      o[qid] = r;
    });
    if (!correct) App.store.update('wrong', o => { const w = o[qid] || { n: 0, added: Date.now() }; w.n++; w.last = Date.now(); if (meta.topic) w.topic = meta.topic; if (meta.kind) w.kind = meta.kind; o[qid] = w; });
    App.store.update('daily', o => { const k = App.dayKey(Date.now()); const d = o[k] || { n: 0, ok: 0 }; d.n++; if (correct) d.ok++; o[k] = d; });
  };
  App.topicStats = function (topicId) {
    const t = App.topicData(topicId);
    const secs = t ? t.sections.map(s => s.id) : [];
    const ss = App.store.get('sections', {});
    const done = secs.filter(id => ss[id] === 'done').length;
    const ans = App.store.get('answers', {});
    let n = 0, ok = 0;
    Object.entries(ans).forEach(([qid, r]) => { if (r.topic === topicId || qid.startsWith(topicId + '-')) { n += r.n; ok += r.ok; } });
    return { sections: secs.length, done, n, ok, acc: n ? ok / n : null, mastery: secs.length ? done / secs.length : 0 };
  };

  /* ---------------- 启动 ---------------- */
  App.start = function () {
    App.applyTheme();
    window.addEventListener('hashchange', App.render);
    document.addEventListener('keydown', e => {
      const typing = /INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '') || (e.target && e.target.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); App.openSearch(); }
      else if (!typing && e.key === '/' && !App.$('.modal-wrap')) { e.preventDefault(); App.openSearch(); }
    });
    App.emit('init');
    App.render();
  };
})();
