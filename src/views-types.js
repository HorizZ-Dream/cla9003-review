/* CLA9003 — 题型通关：按历年期末卷题型顺序，一道真题教会 + 一道新情境变式 */
(function () {
  'use strict';
  const App = window.App;
  const h = App.h;
  const UI = App.ui;
  const D = () => window.DATA || {};
  const T = () => {
    const raw = (D().types && D().types.types) || [];
    // CLA9003 试卷顺序：Section 1 论述题（exam !== 'A'）在前，Section 2 案例分析（exam === 'A'）在后
    return raw.filter(t => t.exam !== 'A').concat(raw.filter(t => t.exam === 'A'));
  };

  const doneMap = () => App.store.get('typesDone', {});
  const isDone = id => !!doneMap()[id];
  const markDone = (id, v) => App.store.update('typesDone', o => { if (v) o[id] = 1; else delete o[id]; });
  const secLabel = t => (t.exam === 'A' ? 'Section 2 · 案例' : 'Section 1 · 论述');
  const getZh = (en, zh) => zh || (en && App.zhTr && App.zhTr(en)) || '';

  /** 英文主 + 中文小字；纯中文模式只显示中文 */
  function bi(en, zh) {
    const z = getZh(en, zh);
    if (!en && !z) return '';
    if (App.lang === 'zh') return `<span class="bi-zh-inline">${App.md(z || en)}</span>`;
    if (App.lang === 'en' || !z || z === en) return `<span class="bi-en-inline">${App.md(en)}</span>`;
    return `<span class="bi-en-inline">${App.md(en)}</span><span class="bi-zh-inline">${App.md(z)}</span>`;
  }
  function biBlock(en, zh) {
    const z = getZh(en, zh);
    if (!en && !z) return '';
    if (App.lang === 'zh') return `<div class="bi-zh">${App.md(z || en)}</div>`;
    if (App.lang === 'en' || !z || z === en) return `<div class="bi-en">${App.md(en)}</div>`;
    return `<div class="bi"><div class="bi-en">${App.md(en)}</div><div class="bi-zh">${App.md(z)}</div></div>`;
  }

  function header(active) {
    const list = T();
    const done = list.filter(t => isDone(t.id)).length;
    const nEssay = list.filter(t => t.exam !== 'A').length;
    const nCase = list.filter(t => t.exam === 'A').length;
    return h('div', { class: 'card' },
      h('div', { class: 'row between' },
        h('div', null,
          h('h1', { style: { margin: '0 0 .2rem' } }, '题型通关'),
          h('div', { class: 'muted small' }, `按 7 份历年期末卷拆成 ${list.length} 个高频题型（${nEssay} 个论述题型 + ${nCase} 个案例题型）：先看 1 道真题答题骨架，再做 1 道新情境变式题。时间紧时从这里刷起最直接。`)),
        h('div', { style: { minWidth: '160px' } },
          h('div', { class: 'small muted' }, `已通关 ${done}/${list.length}`),
          UI.meter(list.length ? done / list.length : 0),
          h('div', { class: 'btn-row mt1' },
            h('a', { class: 'btn small primary', href: '#/types/' + (list.find(t => !isDone(t.id)) || list[0] || { id: 'essay-1' }).id }, done ? '继续通关' : '从第 1 型开始')))),
      h('div', { class: 'chips mt1' },
        h('span', { class: 'badge accent' }, 'Section 1 · 论述题'),
        h('span', { class: 'badge' }, 'Section 2 · 案例分析'),
        h('span', { class: 'badge gold' }, '每型约 5–8 分钟')));
  }

  App.views.types = function (args, query) {
    const list = T();
    if (!list.length) {
      return h('div', { class: 'page' }, UI.empty('题型清单暂未加载', '请确认已生成题型数据后刷新页面。'));
    }
    const id = args[0];
    if (!id) return listPage(list);

    const idx = list.findIndex(t => t.id === id);
    if (idx < 0) return listPage(list);
    return detailPage(list, idx);
  };

  function listPage(list) {
    const page = h('div', { class: 'page' });
    page.append(header());
    page.append(h('div', { class: 'mt2' }, h('div', { class: 'section-title' }, h('h2', null, '按考试顺序逐型突破'), h('div', { class: 'line' }))));
    const grid = h('div', { class: 'grid wide' });
    list.forEach((t, i) => {
      const done = isDone(t.id);
      const tZh = getZh(t.title, t.titleZh);
      const titleHtml = App.lang === 'zh'
        ? `<b>${App.md(tZh || t.title)}</b><div class="muted small">${App.md(t.title)}</div>`
        : App.lang === 'en'
          ? `<b>${App.md(t.title)}</b>`
          : `<b>${App.md(t.title)}</b><div class="muted small">${App.md(tZh || '')}</div>`;
      grid.append(h('a', { class: 'card card-hover card-link', href: '#/types/' + t.id, style: done ? { borderColor: 'var(--ok)' } : null },
        h('div', { class: 'row between' },
          h('div', { class: 'row', style: { gap: '.4rem' } },
            h('span', { class: 'tag' }, String(i + 1).padStart(2, '0')),
            h('span', { class: 'badge ' + (t.exam === 'A' ? '' : 'accent') }, secLabel(t)),
            h('span', { class: 'badge' }, (t.marks || '') + ' 分')),
          done ? h('span', { class: 'badge ok' }, '✓ 已通关') : null),
        h('div', { class: 'mt1', html: titleHtml }),
        h('div', { class: 'muted tiny mt1' }, (t.years || []).join(' · '))));
    });
    page.append(grid);
    return page;
  }

  function detailPage(list, idx) {
    const t = list[idx];
    const page = h('div', { class: 'page' });
    const prev = list[idx - 1], next = list[idx + 1];

    const tZh = getZh(t.title, t.titleZh);
    page.append(h('div', { class: 'card' },
      h('div', { class: 'row between' },
        h('div', null,
          h('a', { class: 'small muted', href: '#/types' }, '← 全部题型'),
          h('div', { class: 'row', style: { gap: '.4rem', marginTop: '.2rem' } },
            h('span', { class: 'tag' }, `${idx + 1}/${list.length}`),
            h('span', { class: 'badge ' + (t.exam === 'A' ? '' : 'accent') }, secLabel(t)),
            h('span', { class: 'badge' }, (t.marks || '') + ' 分'),
            (t.years || []).map(y => h('span', { class: 'badge gold' }, y))),
          h('h1', { style: { margin: '.3rem 0 .1rem' } }, App.lang === 'zh' ? (tZh || t.title) : t.title),
          App.lang === 'en' ? null : h('div', { class: 'muted' }, App.lang === 'zh' ? t.title : (tZh || ''))),
        h('div', { class: 'btn-row', style: { alignSelf: 'flex-start' } },
          prev ? h('a', { class: 'btn small', href: '#/types/' + prev.id }, '← 上一型') : null,
          next ? h('a', { class: 'btn small', href: '#/types/' + next.id }, '下一型 →') : null)),
      h('div', { class: 'callout tip mt1' }, h('b', null, '一眼识别：'), ' ', h('span', { html: bi(t.why || '', t.whyZh) }))));

    // 真题讲解
    const teach = t.teach || {};
    const teachCalc = teach.calc || t.calc || null;
    const steps = h('div', { class: 'steps-box' },
      h('div', { class: 'steps-title', style: { textTransform: 'none' } }, `真题拆解 · ${teach.source || ''}${teach.page ? ' · p.' + teach.page : ''}`),
      h('div', { class: 'q-text', html: biBlock(teach.brief, teach.briefZh) }),
      h('ol', { class: 'steps' }, (teach.steps || []).map(s => h('li', { html: bi(s.en, s.zh) }))),
      teachCalc ? UI.calcBox(teachCalc) : null,
      teach.answer ? h('div', { class: 'callout good', html: '<b>' + (App.lang === 'en' ? 'Answer: ' : App.lang === 'zh' ? '参考答案：' : '参考答案 / Answer：') + '</b>' + biBlock(teach.answer, teach.answerZh) }) : null);

    // 练习
    const pr = t.practice || {};
    const isMcq = Array.isArray(pr.options) && pr.options.length > 0;
    const result = h('div', { class: 'result-line' });
    const explain = h('div', { class: 'explain', hidden: true },
      pr.explainZh && App.lang !== 'en' ? h('div', { class: 'callout', html: biBlock('', pr.explainZh || '') }) : null,
      h('div', { class: 'steps-box' }, h('div', { class: 'steps-title', style: { textTransform: 'none' } }, '变式题步骤'), h('ol', { class: 'steps' }, (pr.steps || []).map(x => h('li', { html: bi(x.en, x.zh) })))));
    let graded = false;
    const finish = (ok, msg) => {
      if (graded) return;
      graded = true;
      result.className = 'result-line ' + (ok ? 'ok' : 'bad');
      result.textContent = msg;
      explain.hidden = false;
      markDone(t.id, true);
      App.recordAnswer('type-' + t.id, ok, { topic: 'type' });
    };

    let answerBody;
    if (isMcq) {
      const optBtns = pr.options.map((o, i) => h('button', { class: 'option', onclick: () => pick(i) },
        h('span', { class: 'opt-key' }, 'ABCDEFGH'[i]),
        h('span', { html: bi(o, pr.optionsZh && pr.optionsZh[i]) })));
      const pick = i => {
        if (graded) return;
        optBtns.forEach(b => { b.disabled = true; });
        optBtns[pr.answerIndex].classList.add('correct');
        if (i !== pr.answerIndex) optBtns[i].classList.add('wrong');
        const ok = i === pr.answerIndex;
        finish(ok, ok
          ? App.trText('✓ 答对了，这型稳了')
          : App.trText('✗ 选错了，正确答案是 ') + 'ABCDEFGH'[pr.answerIndex]);
      };
      answerBody = h('div', { class: 'options' }, optBtns);
    } else {
      const ansArr = Array.isArray(pr.answer) ? pr.answer : [pr.answer];
      const labels = pr.labels || [];
      const inputs = ansArr.map((v, i) => App.field(labels[i] || (ansArr.length > 1 ? '答案 ' + (i + 1) : '答案'), { type: 'number', step: 'any', placeholder: '输入数字' }));
      const check = () => {
        if (graded) return;
        const vals = inputs.map(f => { const raw = String(f.input.value || '').trim(); return raw === '' ? NaN : Number(raw); });
        if (vals.some(v => !isFinite(v))) { App.toast(App.trText('请先把所有空填完再交卷'), 'warn'); return; }
        const tol = typeof pr.tol === 'number' ? pr.tol : 0.01;
        const ok = vals.length === ansArr.length && vals.every((v, i) => Math.abs(v - ansArr[i]) <= tol + 1e-9);
        inputs.forEach(f => { f.input.disabled = true; });
        finish(ok, ok
          ? App.trText('✓ 算对了（在容差范围内）')
          : App.trText('✗ 没对上，参考值：') + ansArr.map((v, i) => (labels[i] ? labels[i] + ' = ' : '') + v).join(App.lang === 'en' ? '; ' : '；'));
      };
      inputs.forEach(f => f.input.addEventListener('keydown', e => { if (e.key === 'Enter') check(); }));
      answerBody = h('div', null, h('div', { class: 'answer-inputs' }, inputs.map(f => f.wrap)),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: check }, '提交判分')));
    }

    const practiceCalc = pr.calc || (!isMcq ? t.calc : null);
    const practiceCard = h('div', { class: 'card mt2' },
      h('div', { class: 'row between' },
        h('h2', { class: 'mb0' }, '轮到你做'),
        h('span', { class: 'badge' }, isMcq ? '同型变式 · 单选' : '同型变式 · 换数手算')),
      h('div', { class: 'q-text mt1', html: biBlock(pr.q, pr.qZh) }),
      practiceCalc ? UI.calcBox(practiceCalc) : null,
      answerBody,
      h('div', { class: 'btn-row mt1' }, h('button', { class: 'btn ghost', onclick: () => { explain.hidden = false; } }, '直接看步骤')),
      result, explain);

    const nextZh = next ? getZh(next.title, next.titleZh) : '';
    const actions = h('div', { class: 'card mt2 row between' },
      h('div', null,
        h('b', null, next ? (App.lang === 'en' ? 'Next up: ' + next.title : '下一型：' + (App.lang === 'zh' ? (nextZh || next.title) : next.title)) : '全部题型都过完了'),
        h('div', { class: 'muted small' }, next ? (App.lang === 'en' ? '' : (App.lang === 'zh' ? next.title : nextZh)) : '回列表复查薄弱题型，或去历年卷限时演练。')),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn', onclick: () => { markDone(t.id, false); App.render(); } }, '重标未过'),
        next ? h('a', { class: 'btn primary', href: '#/types/' + next.id, onclick: () => markDone(t.id, true) }, '通关并进下一型 →') : h('a', { class: 'btn primary', href: '#/types' }, '返回题型列表')));

    page.append(h('div', { class: 'card mt2' }, steps), practiceCard, actions);
    return page;
  }
})();