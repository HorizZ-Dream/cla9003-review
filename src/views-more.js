/* CLA9003 复习站 — 进度 / 计划 / 关于 */
(function () {
  'use strict';
  const App = window.App;
  const h = App.h;
  const UI = App.ui;
  const S = window.S;

  /* =========================================================
   * 进度
   * ======================================================= */
  App.views.progress = function () {
    const page = h('div', { class: 'page' });
    const topics = UI.topics();
    const sections = App.store.get('sections', {});
    const answers = App.store.get('answers', {});
    const wrong = App.store.get('wrong', {});
    const daily = App.store.get('daily', {});
    const fcs = App.store.get('fcstats', {});

    let totalSec = 0, doneSec = 0, nAns = 0, nOk = 0;
    topics.forEach(t => (t.sections || []).forEach(s => { totalSec++; if (sections[s.id] === 'done') doneSec++; }));
    Object.values(answers).forEach(r => { nAns += r.n; nOk += r.ok; });

    // 连续天数
    let streak = 0;
    for (let i = 0; i < 400; i++) {
      const k = App.dayKey(Date.now() - i * 86400000);
      const d = daily[k];
      if (d && d.n > 0) streak++;
      else if (i > 0) break;
    }
    const fcSeen = Object.keys(fcs).length;
    const fcYes = Object.values(fcs).filter(x => x.last === 'yes').length;

    page.append(h('h1', null, '复习进度'),
      h('p', { class: 'muted' }, '所有勾选、作答与错题记录都只保存在当前浏览器（localStorage）。换设备或清理缓存前，记得在底部导出备份。'));

    page.append(h('div', { class: 'grid mt2' },
      h('div', { class: 'card' }, h('div', { class: 'muted small' }, '知识点掌握'), h('b', { style: { fontSize: '1.8rem', fontFamily: 'var(--font-serif)' } }, `${doneSec} / ${totalSec}`), UI.meter(totalSec ? doneSec / totalSec : 0)),
      h('div', { class: 'card' }, h('div', { class: 'muted small' }, '累计做题'), h('b', { style: { fontSize: '1.8rem', fontFamily: 'var(--font-serif)' } }, nAns), h('div', { class: 'muted small' }, `正确率 ${nAns ? UI.fmtPct(nOk / nAns) : '—'}`)),
      h('div', { class: 'card' }, h('div', { class: 'muted small' }, '连续学习'), h('b', { style: { fontSize: '1.8rem', fontFamily: 'var(--font-serif)' } }, streak + ' 天'), h('div', { class: 'muted small' }, `今日 ${(daily[App.dayKey(Date.now())] || {}).n || 0} 题`)),
      h('div', { class: 'card' }, h('div', { class: 'muted small' }, '闪卡'), h('b', { style: { fontSize: '1.8rem', fontFamily: 'var(--font-serif)' } }, `${fcYes} / ${fcSeen}`), h('div', { class: 'muted small' }, '标记「会」/ 已过')),
      h('div', { class: 'card' }, h('div', { class: 'muted small' }, '错题本'), h('b', { style: { fontSize: '1.8rem', fontFamily: 'var(--font-serif)' } }, Object.keys(wrong).length), h('div', { class: 'muted small' }, h('a', { href: '#/wrong' }, '去看看 →')))));

    // 主题表
    const rows = topics.map(t => {
      const st = App.topicStats(t.id);
      return h('tr', null,
        h('td', null, h('a', { href: '#/topic/' + t.id }, App.topicName(t.id))),
        h('td', { class: 'num' }, `${st.done}/${st.sections}`),
        h('td', null, UI.meter(st.mastery, 'thin')),
        h('td', { class: 'num' }, st.n),
        h('td', { class: 'num' }, st.acc == null ? '—' : UI.fmtPct(st.acc)),
        h('td', null, h('a', { class: 'btn small ghost', href: `#/practice?topic=${t.id}&n=10` }, '练 10 题')));
    });
    page.append(h('section', { class: 'card mt2' },
      h('h2', null, '分主题'),
      h('table', { class: 'table' },
        h('thead', null, h('tr', null, h('th', null, '主题'), h('th', null, '掌握'), h('th', null, '进度'), h('th', null, '做题'), h('th', null, '正确率'), h('th', null, ''))),
        h('tbody', null, rows))));

    page.append(h('section', { class: 'card mt2' },
      h('h2', null, '最近做题'),
      UI.heatmap(56)));

    // 数据管理
    const file = h('input', { type: 'file', accept: '.json', style: { display: 'none' } });
    file.addEventListener('change', async () => {
      const f = file.files[0]; if (!f) return;
      try {
        const obj = JSON.parse(await f.text());
        App.store.replaceAll(obj);
        App.toast('已导入进度');
        App.render();
      } catch (e) { App.toast('导入失败：不是有效的进度文件', 'warn'); }
    });
    page.append(h('section', { class: 'card mt2' },
      h('h2', null, '数据'),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn', onclick: () => App.download('cla9003-progress-' + App.dayKey(Date.now()) + '.json', JSON.stringify(App.store.all(), null, 2)) }, '导出进度'),
        h('button', { class: 'btn', onclick: () => file.click() }, '导入进度'),
        h('button', {
          class: 'btn danger', onclick: () => App.confirm(App.trText('确认清空全部学习记录（掌握进度、作答、错题、闪卡）？已导出的备份不受影响。'), () => { App.store.reset(); App.render(); App.toast(App.trText('已清空')); }, App.trText('清空')),
        }, '清空记录'),
        file),
      h('div', { class: 'muted small mt1' }, '导出的 JSON 文件可以传到另一台设备，点「导入进度」原样恢复。')));

    return page;
  };

  /* =========================================================
   * 计划
   * ======================================================= */
  App.views.plan = function () {
    const page = h('div', { class: 'page' });
    const meta = window.DATA.meta || {};
    const units = UI.units();
    const left = UI.unitsLeft();
    const days = UI.daysToExam();
    const per = UI.perDay();
    const exam = App.examDate();

    page.append(h('h1', null, '考前计划'),
      h('p', { class: 'muted' }, '把你还没掌握的小节均摊到考前每一天；在主题页勾选「已掌握」后，清单会自动缩减并重算节奏。'));

    const dtVal = exam.toISOString().slice(0, 16);
    const dt = h('input', { class: 'input', type: 'datetime-local', value: (() => {
      const d = exam; const p = n => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
    })() });
    page.append(h('div', { class: 'card mt2' },
      h('div', { class: 'row between', style: { alignItems: 'flex-end' } },
        h('label', { class: 'field' }, h('span', { class: 'field-label' }, '考试时间'), dt, h('span', { class: 'field-hint' }, '默认日期为占位（2 小时闭卷），请改成你本学期的真实考试时间')),
        h('button', {
          class: 'btn primary', onclick: () => {
            const v = dt.value; if (!v) return;
            App.store.set('examDate', v);
            App.toast(App.trText('已更新考试时间'));
            App.render();
          },
        }, '保存')),
      h('div', { class: 'hero-stats mt2' },
        h('div', { class: 'hero-stat' }, h('span', null, '距考试'), h('b', null, days + ' 天')),
        h('div', { class: 'hero-stat' }, h('span', null, '剩余知识点'), h('b', null, left.length + ' 节')),
        h('div', { class: 'hero-stat' }, h('span', null, '建议每天'), h('b', null, per + ' 节')),
        h('div', { class: 'hero-stat' }, h('span', null, '全部节数'), h('b', null, units.length + ' 节')))));

    page.append(h('div', { class: 'callout warn mt2' }, left.length > days * per
      ? `已掌握 ${units.length - left.length} 节，还剩 ${left.length} 节；按当前考期每天需过 ${per} 节。时间偏紧，直接优先刷「题型通关」和带核心框架与案例的小节。`
      : `已掌握 ${units.length - left.length} 节，还剩 ${left.length} 节；每天推进 ${per} 节即可。记得留出考前最后 1–2 天专攻历年卷和错题。`));

    // 未来 7 天
    const tl = h('ul', { class: 'timeline mt1' });
    const daysList = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(Date.now() + d * 86400000);
      const chunk = left.slice(d * per, (d + 1) * per);
      daysList.push({ date, chunk });
    }
    daysList.forEach(({ date, chunk }, i) => {
      const label = i === 0 ? '今天' : i === 1 ? '明天' : '周' + App.weekday(date);
      tl.append(h('li', { class: i === 0 ? '' : '' },
        h('div', { class: 'tl-date' }, `${label} · ${date.getMonth() + 1}/${date.getDate()}`),
        chunk.length ? h('ul', { class: 'points', style: { margin: '.2rem 0 0' } }, chunk.map(u => h('li', null,
          h('a', { href: `#/topic/${u.topic}?at=${u.section}`, html: App.pick(u.title) }),
          h('span', { class: 'muted small' }, ' · ' + App.topicName(u.topic)))))
          : h('div', { class: 'muted small' }, i === 6 ? '机动 / 补漏' : '（没有剩余节，刷题即可）')));
    });
    page.append(h('section', { class: 'card mt2' }, h('h2', null, '接下来 7 天'), tl,
      left.length > per * 7 ? h('div', { class: 'muted small' }, `未来 7 天按每天 ${per} 节可安排 ${per * 7} 节，其余 ${left.length - per * 7} 节顺延在后；时间不够就优先抓 Section 1 高频论述框架与 Section 2 案例题型。`) : null));

    // 全部节清单
    const byTopic = {};
    left.forEach(u => { (byTopic[u.topic] = byTopic[u.topic] || []).push(u); });
    const pending = h('div', { class: 'stack' }, Object.keys(byTopic).map(tid => {
      const chips = h('div', { class: 'chips mt1' }, byTopic[tid].map(u => h('a', { class: 'chip', href: `#/topic/${u.topic}?at=${u.section}`, html: App.pick(u.title) })));
      return h('div', null,
        h('div', { class: 'row between' }, h('b', null, App.topicName(tid)), h('span', { class: 'muted small' }, byTopic[tid].length + ' 节')),
        chips);
    }));
    page.append(h('section', { class: 'card mt2' },
      h('h2', null, '待掌握清单'),
      left.length ? pending : h('p', { class: 'muted' }, '全部小节已勾选掌握，去刷历年卷和错题吧。')));

    page.append(h('div', { class: 'callout tip mt2' },
      h('b', null, '考前 3 天冲刺建议：'),
      h('ol', { style: { margin: '.3em 0 0' } },
        h('li', null, '先用 1 天走完「题型通关」16 个高频题型（11 个论述 + 5 个案例），确保每类大题都知道起手框架、案例证据怎么提、结论怎么收。'),
        h('li', null, '每天限时 2 小时整卷演练 1 份近期期末真题（如 2024-25 S2、2025-26 S2），独立写完 3 道论述提纲 + 2 个案例分析与评分表，当场对照高分骨架查漏。'),
        h('li', null, '考前最后一晚不再开新内容：集中清零「错题本」、默背高频框架（NPD 团队结构、新产品六类、Sternberg 五成分、SIT 五模式、通用设计七原则、评分模型），睡前速过一遍闪卡。'))));
    return page;
  };

  /* =========================================================
   * 关于
   * ======================================================= */
  App.views.about = function () {
    const page = h('div', { class: 'page' });
    const meta = window.DATA.meta || {};
    const c = meta.counts || {};
    const zhCount = Object.keys(window.DATA.zh || {}).length;
    const typeCount = (window.DATA.types && window.DATA.types.types && window.DATA.types.types.length) || 0;
    page.append(h('h1', null, '关于与使用说明'),
      h('div', { class: 'card mt1' },
        h('h2', null, '课程'),
        h('table', { class: 'table' },
          h('tbody', null,
            h('tr', null, h('th', null, '课程'), h('td', null, meta.course || 'CLA9003 Innovation in Practice')),
            h('tr', null, h('th', null, '中文名'), h('td', null, meta.courseZh || '创新实践')),
            h('tr', null, h('th', null, '开课院校'), h('td', null, meta.term || 'Lingnan University')),
            h('tr', null, h('th', null, '考试形式'), h('td', null, meta.examText || '2 小时 · 100 分 · 3 道论述 + 2 个案例（6 题全必答）')))),
        h('div', { class: 'callout mt1' }, '期末为 2 小时闭卷考试，6 题全必答（近年卷为 Section 1 三道论述题 50 分 + Section 2 两个案例分析 50 分）。论述题重在完整列出框架、解释维度并给贴切例子；案例题重在紧扣题干事实（SIT 改动组件、Form/Technology/Benefit、评分表计算与取舍）给出明确建议。')));

    page.append(h('div', { class: 'card mt2' },
      h('h2', null, '内容怎么来的'),
      h('ul', null,
        h('li', null, '全站考点紧扣 2021-22 至 2025-26 的 7 份 CLA9003 期末真题整理，按 Section 1 论述题与 Section 2 案例分析拆成 16 个高频题型与 8 大核心主题。'),
        h('li', null, '历年卷题面以精简要点呈现，并保留原卷页码索引（L1–L7 对应 7 份试卷）；部分案例原文未附在试卷 PDF 内且无官方评分标准，SIT 案例判定与通用框架对照均已标明前提，请结合课堂讲义与案例材料核对。'),
        h('li', null, '144 道原创自测题（48 道判断 + 96 道单选）与 200 张闪卡围绕真题考点重新设计新情境，方便反复巩固框架辨析与案例判断。'),
        h('li', null, '右上角「EN+中 / EN / 中」可随时切换显示：默认英文为主、中文小字对照，方便熟悉英文考题表述的同时快速抓住思路。')),
      h('div', { class: 'callout warn mt1' }, '版权说明：CLA9003 历年期末试卷及课程资料的版权归 Lingnan University 及相关授课教师所有。本站仅保留个人备考用的考点梳理、题型改写与独立练习，不包含亦不传播原始试卷 PDF。')));

    page.append(h('div', { class: 'card mt2' },
      h('h2', null, '数据'),
      h('table', { class: 'table' },
        h('tbody', null,
          h('tr', null, h('th', null, '题型通关'), h('td', null, typeCount)),
          h('tr', null, h('th', null, '核心主题'), h('td', null, c.topics || 0)),
          h('tr', null, h('th', null, '知识小节'), h('td', null, c.sections || 0)),
          h('tr', null, h('th', null, '核心框架'), h('td', null, c.formulas || 0)),
          h('tr', null, h('th', null, '案例精讲'), h('td', null, c.examples || 0)),
          h('tr', null, h('th', null, '原创自测题'), h('td', null, c.questions || 0)),
          h('tr', null, h('th', null, '速背闪卡'), h('td', null, c.flashcards || 0)),
          h('tr', null, h('th', null, '真题小题'), h('td', null, c.problems || 0)),
          h('tr', null, h('th', null, '中文对照词条'), h('td', null, zhCount)),
          h('tr', null, h('th', null, '更新时间'), h('td', null, meta.builtAt || '')))),
      h('div', { class: 'muted small mt1' }, '全部内容静态打包，打开网页即可直接使用，无需联网请求后端。')));

    page.append(h('div', { class: 'card mt2' },
      h('h2', null, '使用说明'),
      h('ul', null,
        h('li', null, '零依赖运行：打开网页即可离线使用，刷题、查框架、看真题与辅助工具均在浏览器本地执行。'),
        h('li', null, '本地存储：掌握进度、作答记录、错题本与自定义考期保存在浏览器 localStorage（键名 cla9003-review-v1），换设备请前往「进度」页导出或导入。'),
        h('li', null, '语言与主题：右上角可切换「EN+中 / EN / 中」三种对照模式以及浅色／深色主题，适配不同复习环境。'),
        h('li', null, '常用快捷键：按 / 或 Ctrl+K 随时站内搜索；闪卡页按空格翻面、1/2/3 标记熟练度、左右方向键切卡；Esc 关闭弹窗。'))));
    return page;
  };
})();