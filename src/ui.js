/* CLA9003 复习站 — 通用 UI 组件与题库判分
 * 依赖 core.js（App.h / App.md / App.store …）与 data.js（window.DATA）。
 */
(function () {
  'use strict';
  const App = window.App;
  const h = App.h;
  const S = window.S;
  const UI = (App.ui = {});

  /* ---------------- 查数据 ---------------- */
  UI.topic = id => (window.DATA.topics || []).find(t => t.id === id) || null;
  UI.paper = id => (window.DATA.papers || []).find(p => p.id === id) || null;
  UI.topics = () => window.DATA.topics || [];
  UI.papers = () => window.DATA.papers || [];
  UI.lec = n => (window.DATA.lectures || {})[n] || null;

  /* ---------------- 小件 ---------------- */
  UI.level = lv => h('span', { class: 'tag', title: '难度：1 基础 / 2 中等 / 3 考试难度' }, { 1: '基础', 2: '中等', 3: '难' }[lv] || 'L' + lv);
  UI.typeName = t => ({ tf: '判断', mcq: '单选', num: '数值', calc: '案例分析', essay: '论述' }[t] || t);
  UI.typeBadge = t => h('span', { class: 'badge' }, UI.typeName(t));
  UI.topicBadge = id => h('span', { class: 'badge accent' }, App.topicName(id));

  UI.meter = (v, cls) => h('div', { class: 'meter' + (cls ? ' ' + cls : '') }, h('i', { style: { width: Math.round(Math.max(0, Math.min(1, v)) * 100) + '%' } }));

  UI.empty = (title, text, action) => h('div', { class: 'empty' }, h('b', null, title), text ? h('div', null, text) : null, action || null);

  /* ---------------- 引用链接 ---------------- */
  UI.refs = refs => (refs ? App.refLinks(refs) : null);

  /* ---------------- 按计算器（Casio fx-50FH II） ---------------- */
  UI.calcBox = function (calc) {
    if (!calc || !Array.isArray(calc.keys) || !calc.keys.length) return null;
    const fHtml = calc.formula
      ? (String(calc.formula).includes('$') ? App.md(calc.formula) : App.tex(calc.formula, true))
      : '';
    const copyBtn = h('button', {
      type: 'button',
      class: 'btn small ghost calc-copy',
      onclick: () => App.copy(calc.keys.join('\n')),
    }, '复制按键');
    const summary = document.createElement('summary');
    summary.className = 'calc-sum';
    summary.textContent = '按计算器 · fx-50FH II';
    return h('details', { class: 'calc-box' },
      summary,
      h('div', { class: 'calc-body' },
        fHtml ? h('div', { class: 'calc-formula tex-block', html: fHtml }) : null,
        h('div', { class: 'calc-keys-head' },
          h('span', { class: 'calc-label' }, '按键流水'),
          copyBtn),
        h('ol', { class: 'calc-keys' }, calc.keys.map(k => h('li', null, h('code', { text: String(k) })))),
        calc.hint ? h('div', { class: 'calc-hint', html: '<b>' + App.esc(App.trText ? App.trText('防错：') : '防错：') + '</b>' + App.md(calc.hint) }) : null));
  };

  /* ---------------- 框架 ---------------- */
  UI.formulaBlock = function (f) {
    const tex = (App.lang === 'zh' && App.zhTr && App.zhTr(f.tex)) || (App.lang !== 'zh' && App.tr && App.tr(f.tex)) || f.tex;
    const copy = h('button', { class: 'btn small ghost', title: '复制 LaTeX', onclick: () => App.copy(tex) }, '复制 TeX');
    return h('div', { class: 'formula', id: 'f-' + f.id },
      h('div', { class: 'formula-head' },
        h('div', { class: 'formula-name', html: App.bt(f.name) }),
        h('div', { class: 'row', style: { gap: '.3rem' } }, f.ref ? App.refLinks(f.ref) : null, copy)),
      h('div', { class: 'tex-block', html: App.tex(tex, true) }),
      f.note ? h('div', { class: 'formula-note', html: App.bmd(f.note) }) : null);
  };

  /* ---------------- 例题 ---------------- */
  UI.exampleBlock = function (e) {
    const body = h('div', { class: 'example-body' },
      h('div', { class: 'setup', html: App.bmd(e.setup) }),
      e.steps && e.steps.length ? App.steps(e.steps) : null,
      e.answer != null ? h('div', { class: 'callout good', html: '<b>' + (App.lang === 'zh' ? '答案：' : 'Answer: ') + '</b>' + App.bmd(String(e.answer)) }) : null);
    body.hidden = true;
    const btn = h('button', { class: 'btn small', onclick: () => { body.hidden = !body.hidden; btn.textContent = App.trText(body.hidden ? '展开步骤与答案' : '收起'); } }, '展开步骤与答案');
    return h('div', { class: 'example' },
      h('div', { class: 'formula-head' }, h('h4', { html: App.bt(e.title || '例题') }), h('div', { class: 'row', style: { gap: '.4rem' } }, e.ref ? App.refLinks(e.ref) : null, btn)),
      h('div', { class: 'setup', html: App.bmd(e.setup) }),
      body);
  };

  /* ---------------- 主题卡片 ---------------- */
  UI.topicCard = function (t) {
    const st = App.topicStats(t.id);
    const nQ = (t.questions || []).length;
    const nF = (t.sections || []).reduce((a, s) => a + (s.formulas || []).length, 0);
    const titleZh = App.zhTr && App.zhTr(t.title);
    const mainTitle = App.lang === 'zh' ? (titleZh || t.title || t.id) : (t.titleEn || t.title || t.id);
    const subTitle = App.lang === 'zh'
      ? (t.titleEn || t.title || '')
      : App.lang === 'en'
        ? ''
        : (titleZh && titleZh !== mainTitle ? titleZh : (t.titleEn && t.titleEn !== mainTitle ? t.titleEn : ''));
    return h('a', { class: 'card card-hover card-link', href: '#/topic/' + t.id },
      h('div', { class: 'row between', style: { alignItems: 'flex-start' } },
        h('div', null,
          h('h3', { style: { marginBottom: '.1rem' } }, mainTitle),
          subTitle ? h('div', { class: 'muted small' }, subTitle) : null),
        h('span', { class: 'badge gold' }, 'L' + (t.lecs || []).join('·'))),
      h('div', { class: 'muted small', style: { margin: '.45rem 0 .6rem' } }, (App.pick(t.overview) || '').slice(0, 120) + ((App.pick(t.overview) || '').length > 120 ? '…' : '')),
      UI.meter(st.mastery, 'thin'),
      h('div', { class: 'row between small muted', style: { marginTop: '.4rem' } },
        h('span', null, `掌握 ${st.done}/${st.sections} 节`),
        h('span', null, `${nF} 框架 · ${nQ} 题`)));
  };

  /* ---------------- 题目 ---------------- */
  UI.plainQ = q => App.plain(q.q || '');

  function numText(v) { return typeof v === 'number' ? S.fmt(v, 4) : String(v); }

  UI.answerText = function (q) {
    if (q.type === 'tf') return q.answer ? '正确（True）' : '错误（False）';
    if (q.type === 'mcq') {
      const letter = 'ABCDEFGH'[q.answer];
      return `${letter}. ${App.plain(App.pick((q.options || [])[q.answer] || ''))}`;
    }
    const ans = Array.isArray(q.answer) ? q.answer : [q.answer];
    const labels = q.labels || [];
    return ans.map((v, i) => (labels[i] ? App.pick(labels[i]) + ' = ' : '') + numText(v)).join('; ') + (q.unit ? ' ' + q.unit : '');
  };

  function gradeNum(q, vals) {
    const ans = Array.isArray(q.answer) ? q.answer : [q.answer];
    const tol = typeof q.tol === 'number' ? q.tol : 1e-9;
    if (vals.length !== ans.length) return false;
    return vals.every((v, i) => Number.isFinite(v) && Math.abs(v - ans[i]) <= tol + 1e-9);
  }

  /** 渲染作答区。opts.onGraded(correct, info)；opts.hideExplain */
  UI.answerBox = function (q, opts = {}) {
    const box = h('div', { class: 'answer-box' });
    let graded = false;
    const record = ok => {
      if (graded) return;
      graded = true;
      App.recordAnswer(q.id, ok, { topic: q._topic || q.topic, kind: q.type });
      opts.onGraded && opts.onGraded(ok);
    };

    const explain = h('div', { class: 'explain', hidden: true },
      h('div', { class: 'callout ' + (opts._ok ? 'good' : 'info'), html: '<b>' + (App.lang === 'zh' ? '解析：' : 'Solution: ') + '</b>' + App.bmd(q.explain || '') }),
      q.steps && q.steps.length ? App.steps(q.steps) : null);
    if (opts.hideExplain) explain.hidden = true;

    const showResult = (ok, extra) => {
      explain.hidden = false;
      explain.firstChild.className = 'callout ' + (ok ? 'good' : 'bad');
      res.className = 'result-line ' + (ok ? 'ok' : 'bad');
      res.textContent = (ok ? (App.lang === 'zh' ? '✓ 正确' : '✓ Correct') : (App.lang === 'zh' ? '✗ 不对' : '✗ Not quite')) + (extra ? ' — ' + (App.lang === 'zh' ? extra : App.trText(extra)) : '');
      record(ok);
    };
    const res = h('div', { class: 'result-line' });

    if (q.type === 'tf') {
      const bT = h('button', { class: 'btn', onclick: () => pick(true) }, '正确 True');
      const bF = h('button', { class: 'btn', onclick: () => pick(false) }, '错误 False');
      const pick = v => {
        if (graded) return;
        bT.disabled = bF.disabled = true;
        (v ? bT : bF).classList.add('primary');
        showResult(v === q.answer, (App.lang === 'zh' ? '正确答案：' : 'Correct answer: ') + (q.answer ? 'True' : 'False'));
      };
      box.append(h('div', { class: 'btn-row' }, bT, bF));
    } else if (q.type === 'mcq') {
      const opts_ = q.options || [];
      const btns = opts_.map((o, i) => h('button', { class: 'option', onclick: () => pick(i) },
        h('span', { class: 'opt-key' }, 'ABCDEFGH'[i]), h('span', { html: App.bmd(o) })));
      const pick = i => {
        if (graded) return;
        btns.forEach(b => (b.disabled = true));
        btns[q.answer].classList.add('correct');
        if (i !== q.answer) btns[i].classList.add('wrong');
        showResult(i === q.answer, (App.lang === 'zh' ? '正确答案：' : 'Correct answer: ') + 'ABCDEFGH'[q.answer]);
      };
      box.append(h('div', { class: 'options' }, btns));
    } else {
      const ans = Array.isArray(q.answer) ? q.answer : [q.answer];
      const labels = q.labels || [];
      const inputs = ans.map((v, i) => {
        const f = App.field(labels[i] ? App.pick(labels[i]) : (ans.length > 1 ? '答案 ' + (i + 1) : '答案'), { type: 'number', step: 'any', placeholder: '输入数值' });
        f.wrap.classList.add('num-field');
        return f;
      });
      const go = () => {
        if (graded) return;
        const vals = inputs.map(f => {
          const raw = String(f.input.value || '').trim().replace(/[％%]$/, '');
          return raw === '' ? NaN : Number(raw) / (/[％%]$/.test(String(f.input.value).trim()) ? 100 : 1);
        });
        if (vals.some(v => !Number.isFinite(v))) { App.toast(App.lang === 'zh' ? '先填完所有数值（可用小数或百分数）' : 'Fill in every value first (decimals or percentages)', 'warn'); return; }
        const ok = gradeNum(q, vals);
        inputs.forEach(f => { f.input.disabled = true; });
        showResult(ok, (App.lang === 'zh' ? '答案：' : 'Answer: ') + UI.answerText(q) + (q.tol ? (App.lang === 'zh' ? `（容差 ±${S.fmt(q.tol, 4)}）` : ` (tol ±${S.fmt(q.tol, 4)})`) : ''));
      };
      const btn = h('button', { class: 'btn primary', onclick: go }, '对答案');
      inputs.forEach(f => f.input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }));
      box.append(h('div', { class: 'answer-inputs' }, inputs.map(f => f.wrap)), h('div', { class: 'btn-row' }, btn,
        h('button', { class: 'btn ghost', onclick: () => { explain.hidden = false; } }, '看解析')),
        q.calc ? UI.calcBox(q.calc) : null);
    }
    box.append(res, explain);
    return box;
  };

  /** 只展示题目 + 答案（试卷页用），opts.showAnswer 初始 true/false */
  UI.problemCard = function (p, opts = {}) {
    const showAns = !!opts.showAnswer;
    const meta = h('div', { class: 'q-meta' },
      h('span', { class: 'tag' }, p.no || ''),
      UI.typeBadge(p.type),
      p.topic ? UI.topicBadge(p.topic) : null,
      p.points ? h('span', { class: 'badge' }, p.points + ' 分') : null,
      p.source ? h('span', { class: 'badge ' + (p.source === 'ai' ? 'gold' : 'ok'), title: p.source === 'ai' ? '未附官方评分标准，答题骨架与得分计算已逐项核对' : '答案来自官方解答' }, p.source === 'ai' ? '精解' : '官方') : null,
      p.page ? h('span', { class: 'muted small' }, '题 p.' + p.page) : null,
      p.solPage ? h('span', { class: 'muted small' }, '解 p.' + p.solPage) : null);
    const body = h('div', null,
      h('div', { class: 'q-text', html: App.bmd(p.brief || '') }),
      p.options && p.options.length ? h('div', { class: 'options' }, p.options.map((o, i) => h('div', { class: 'option', style: { cursor: 'default' } }, h('span', { class: 'opt-key' }, 'ABCDEFGH'[i]), h('span', { html: App.bmd(o) })))) : null);
    const ansBlock = h('div', null,
      h('div', { class: 'callout good', html: '<b>' + (App.lang === 'zh' ? '答案：' : 'Answer: ') + '</b>' + App.bmd(p.answer == null ? (App.lang === 'zh' ? '（见步骤）' : '(see steps)') : String(p.answer)) }),
      p.calc ? UI.calcBox(p.calc) : null,
      p.steps && p.steps.length ? App.steps(p.steps) : null,
      p.keys && p.keys.length ? h('div', { class: 'callout tip', html: '<b>' + (App.lang === 'zh' ? '考点：' : 'Key ideas:') + '</b><ul style="margin:.2em 0 0">' + p.keys.map(k => '<li>' + App.bmd(k.replace(/^考点：/, '').replace(/^Key idea:\s*/, '')) + '</li>').join('') + '</ul>' }) : null,
      p.pitfalls && p.pitfalls.length ? h('div', { class: 'callout warn', html: '<b>' + (App.lang === 'zh' ? '易错：' : 'Watch out:') + '</b><ul style="margin:.2em 0 0">' + p.pitfalls.map(k => '<li>' + App.bmd(k.replace(/^易错：/, '').replace(/^Common mistake:\s*/, '')) + '</li>').join('') + '</ul>' }) : null,
      p.note ? h('div', { class: 'callout', html: App.bmd(p.note) }) : null);
    ansBlock.hidden = !showAns;
    const toggle = h('button', { class: 'btn small', onclick: () => { ansBlock.hidden = !ansBlock.hidden; toggle.textContent = App.trText(ansBlock.hidden ? '显示答案与过程' : '收起答案'); } }, showAns ? '收起答案' : '显示答案与过程');
    return h('div', { class: 'q-card section-card', id: p.id }, h('div', { class: 'row between' }, meta, toggle), body, ansBlock);
  };

  /* ---------------- 学习计划 ---------------- */
  UI.units = function () {
    const out = [];
    const topics = UI.topics().filter(t => t.id !== 'review');
    // 按考纲顺序：先基础后综合；review 放最后做查漏
    topics.forEach(t => (t.sections || []).forEach(s => out.push({ topic: t.id, section: s.id, title: s.title })));
    const review = UI.topic('review');
    if (review) (review.sections || []).forEach(s => out.push({ topic: 'review', section: s.id, title: s.title }));
    return out;
  };
  UI.unitsLeft = function () {
    const st = App.store.get('sections', {});
    return UI.units().filter(u => st[u.section] !== 'done');
  };
  UI.daysToExam = function () {
    const ms = App.examDate() - Date.now();
    return Math.max(0, Math.ceil(ms / 86400000));
  };
  /** 每天建议节数：按剩余天数均摊，但控制在 2–10 节之间（再多也看不进去） */
  UI.perDay = function () {
    const left = UI.unitsLeft().length;
    const d = Math.max(1, UI.daysToExam() - 1);
    return Math.max(2, Math.min(10, Math.ceil(left / d)));
  };
  UI.overloaded = function () {
    const left = UI.unitsLeft().length;
    return left > Math.max(1, UI.daysToExam() - 3) * 10;
  };

  /* ---------------- 热力图 ---------------- */
  UI.heatmap = function (days = 35) {
    const daily = App.store.get('daily', {});
    const cells = [];
    for (let i = days - 1; i >= 0; i--) {
      const dt = new Date(Date.now() - i * 86400000);
      const k = App.dayKey(dt);
      const d = daily[k] || { n: 0, ok: 0 };
      const lv = d.n >= 12 ? 4 : d.n >= 8 ? 3 : d.n >= 4 ? 2 : d.n >= 1 ? 1 : 0;
      cells.push(h('i', { class: 'l' + lv, title: `${k}：${d.n} 题，正确 ${d.ok}` }));
    }
    return h('div', null, h('div', { class: 'heat' }, cells), h('div', { class: 'muted tiny', style: { marginTop: '.4rem' } }, `最近 ${days} 天刷题记录，颜色越深题量越多`));
  };

  /* ---------------- 搜索索引 ---------------- */
  UI.buildSearch = function () {
    App.searchItems.length = 0;
    const tr = x => [(App.tr && App.tr(x)) || '', (App.zhTr && App.zhTr(x)) || ''].join(' ');
    UI.topics().forEach(t => {
      (t.sections || []).forEach(s => {
        App.addSearch({
          type: '知识点', title: s.title, sub: t.title,
          text: [t.title, s.title, (s.points || []).join(' '), (s.pitfalls || []).join(' '), tr(t.title), tr(s.title), (s.points || []).map(tr).join(' ')].join(' '),
          go: `#/topic/${t.id}?at=${s.id}`,
        });
        (s.formulas || []).forEach(f => App.addSearch({
          type: '框架', title: f.name, sub: t.title + ' · ' + UI.plainQ({ q: f.tex }),
          text: [f.name, f.tex, f.note || '', tr(f.name), tr(f.tex), tr(f.note || '')].join(' '), go: `#/formulas?at=f-${f.id}`,
        }));
      });
      (t.glossary || []).forEach(g => App.addSearch({
        type: '术语', title: `${g.zh} · ${g.en}`, sub: t.title, text: [g.en, g.zh, g.def, tr(g.def)].join(' '),
        go: `#/topic/${t.id}?at=glossary-${t.id}`,
      }));
      (t.flashcards || []).forEach(c => App.addSearch({
        type: '闪卡', title: c.front, sub: t.title, text: [c.front, c.back, tr(c.front), tr(c.back)].join(' '), go: `#/flashcards?topic=${t.id}`,
      }));
      (t.questions || []).forEach(q => App.addSearch({
        type: '题', title: App.plain(q.q).slice(0, 60) + (App.plain(q.q).length > 60 ? '…' : ''), sub: t.title,
        text: [q.q, q.explain || '', (q.options || []).join(' '), tr(q.q), tr(q.explain || ''), (q.options || []).map(tr).join(' ')].join(' '), go: `#/practice?qid=${q.id}`,
      }));
    });
    UI.papers().forEach(p => (p.problems || []).forEach(pr => App.addSearch({
      type: '试卷题', title: `${p.short || p.id} ${pr.no}`, sub: App.plain(pr.brief).slice(0, 50),
      text: [p.title, pr.brief, pr.answer, (pr.keys || []).join(' '), tr(pr.brief), tr(String(pr.answer || ''))].join(' '), go: `#/paper/${p.id}?at=${pr.id}`,
    })));
  };

  /* ---------------- 杂项 ---------------- */
  UI.fmtPct = x => (x == null ? '—' : Math.round(x * 100) + '%');
  UI.jump = hash => App.go(hash);
})();