/* CLA9003 复习站 — 辅助工具（描述统计 / 分布 / 计数 / 区间估计 / 假设检验 / 回归 / 临界值） */
(function () {
  'use strict';
  const App = window.App;
  const h = App.h;
  const UI = App.ui;
  const S = window.S;

  const num = (f, def) => { const v = Number(String(f.input.value).trim()); return Number.isFinite(v) ? v : def; };
  const fmt = (x, d = 4) => (typeof x === 'number' && isFinite(x) ? S.fix(x, d) : '—');
  const kv = rows => App.kv(rows.filter(Boolean));

  const TOOLS = [
    { id: 'desc', name: '描述统计', hint: '粘贴一列数据 → 均值/中位数/标准差/四分位' },
    { id: 'dist', name: '概率分布', hint: '正态 / 二项 / 泊松 / 超几何 / 指数 / 均匀' },
    { id: 'comb', name: '计数与排列', hint: 'nCr、nPr、阶乘' },
    { id: 'ci', name: '区间估计', hint: '均值/比例的置信区间与样本量' },
    { id: 'test', name: '假设检验', hint: 'z/t 检验、比例检验、p 值' },
    { id: 'reg', name: '线性回归', hint: '最小二乘、R²、预测区间' },
    { id: 'crit', name: '临界值', hint: 'z、t、χ²、F 查表值' },
  ];

  /* ============ 描述统计 ============ */
  function toolDesc() {
    const ta = h('textarea', { class: 'input', rows: 5, placeholder: '每行一个数，或用空格/逗号分隔，例如：\n12 15 11 18 20 14' });
    const mode = { v: 'sample' };
    const out = h('div', { class: 'mt2' });
    const run = () => {
      const { nums, bad } = App.parseNums(ta.value);
      out.innerHTML = '';
      if (nums.length < 2) { out.append(h('div', { class: 'muted small' }, '至少输入 2 个数。')); return; }
      const sample = mode.v === 'sample';
      const sorted = S.sorted(nums);
      const q1 = S.quartileCourse(nums, 1), q3 = S.quartileCourse(nums, 3);
      const modes = S.modes(nums);
      const mean = S.mean(nums), sd = S.sd(nums, sample), varr = S.variance(nums, sample);
      out.append(kv([
        ['样本量 n', nums.length],
        ['总和 Σx', fmt(S.sum(nums), 4)],
        ['均值 x̄', fmt(mean)],
        ['中位数', fmt(S.median(nums))],
        ['众数', modes.length ? modes.join(', ') : '无（每个值只出现一次）'],
        ['极差', fmt(S.range(nums))],
        [sample ? '样本方差 s²' : '总体方差 σ²', fmt(varr, 6)],
        [sample ? '样本标准差 s' : '总体标准差 σ', fmt(sd)],
        ['变异系数 CV', fmt((sd / mean) * 100, 2) + '%'],
        ['Q1（课程规则 ' + q1.rule + '）', fmt(q1.value)],
        ['Q3（课程规则 ' + q3.rule + '）', fmt(q3.value)],
        ['IQR = Q3 − Q1', fmt(q3.value - q1.value)],
        ['最小值 / 最大值', fmt(sorted[0]) + ' / ' + fmt(sorted[sorted.length - 1])],
        ['Excel QUARTILE.EXC 的 Q1', fmt(S.quantileInterp(nums, 0.25, 'exc'))],
        ['Excel QUARTILE.INC 的 Q1', fmt(S.quantileInterp(nums, 0.25, 'inc'))],
      ]), h('div', { class: 'muted tiny mt1' }, '课程四分位规则：位置 = q(n+1)/4，整数取该位置、.5 取相邻两数平均、其余四舍五入。Excel 的 QUARTILE.INC/EXC 结果可能和手算不同，考试按课上规则。'));
      if (bad.length) out.append(h('div', { class: 'callout warn' }, '这些片段没认出来：' + bad.join(' ')));
    };
    ta.addEventListener('input', run);
    const seg = App.seg([{ value: 'sample', label: '样本（n−1）' }, { value: 'pop', label: '总体（n）' }], 'sample', v => { mode.v = v; run(); });
    const wrap = h('div', null,
      h('div', { class: 'field' }, h('span', { class: 'field-label' }, '数据'), ta),
      h('div', { class: 'row mt1' }, h('span', { class: 'muted small' }, '分母：'), seg),
      out);
    run();
    return wrap;
  }

  /* ============ 概率分布 ============ */
  function toolDist() {
    const wrap = h('div', null);
    let kind = 'normal';
    const types = [
      ['normal', '正态 N(μ, σ²)'], ['binom', '二项 B(n, p)'], ['pois', '泊松 Poisson(λ)'],
      ['hyper', '超几何'], ['exp', '指数'], ['unif', '均匀 U(a, b)'],
    ];
    const sel = h('select', { class: 'input', style: { maxWidth: '280px' } }, types.map(([v, l]) => h('option', { value: v }, l)));
    const params = h('div', { class: 'form-grid mt1' });
    const out = h('div', { class: 'mt2' });
    let fields = {};

    function build() {
      params.innerHTML = '';
      fields = {};
      const F = (key, label, val, hint) => { const f = App.field(label, { type: 'number', value: val, step: 'any', hint }); fields[key] = f; params.append(f.wrap); return f; };
      if (kind === 'normal') { F('mu', '均值 μ', 0); F('sigma', '标准差 σ', 1, 'σ > 0'); F('x', 'x', 1.96); F('a', '区间下限 a（可空）', ''); F('b', '区间上限 b（可空）', ''); }
      else if (kind === 'binom') { F('n', '试验次数 n', 10); F('p', '成功概率 p', 0.3); F('x', 'x（次数）', 3); }
      else if (kind === 'pois') { F('lam', 'λ（均值）', 4); F('x', 'x（次数）', 2); }
      else if (kind === 'hyper') { F('N', '总体 N', 50); F('K', '总体中成功数 K', 10); F('n', '抽取 n', 8); F('x', 'x', 2); }
      else if (kind === 'exp') { F('lam', '率 λ（=1/均值）', 0.5); F('x', 'x', 2); }
      else { F('a', '下限 a', 0); F('b', '上限 b', 10); F('x', 'x', 4); }
      params.querySelectorAll('input').forEach(i => i.addEventListener('input', run));
      run();
    }
    function run() {
      out.innerHTML = '';
      try {
        if (kind === 'normal') {
          const mu = num(fields.mu, 0), sg = Math.abs(num(fields.sigma, 1)) || 1, x = num(fields.x, 0);
          const rows = [
            ['P(X ≤ ' + fmt(x) + ')', fmt(S.normCdf(x, mu, sg), 4)],
            ['P(X ≥ ' + fmt(x) + ')', fmt(1 - S.normCdf(x, mu, sg), 4)],
            ['z = (x−μ)/σ', fmt((x - mu) / sg, 4)],
            ['密度 f(x)', fmt(S.normPdf(x, mu, sg), 6)],
          ];
          const a = fields.a.input.value === '' ? null : num(fields.a, NaN);
          const b = fields.b.input.value === '' ? null : num(fields.b, NaN);
          if (a != null && b != null && isFinite(a) && isFinite(b)) rows.push([`P(${fmt(a)} ≤ X ≤ ${fmt(b)})`, fmt(S.normCdf(b, mu, sg) - S.normCdf(a, mu, sg), 4)]);
          if (a != null && isFinite(a) && (b == null || !isFinite(b))) rows.push([`P(X ≥ ${fmt(a)})`, fmt(1 - S.normCdf(a, mu, sg), 4)]);
          out.append(kv(rows));
        } else if (kind === 'binom') {
          const n = Math.round(num(fields.n, 1)), p = num(fields.p, 0.5), x = Math.round(num(fields.x, 0));
          out.append(kv([
            ['P(X = ' + x + ')', fmt(S.binomPmf(x, n, p), 6)],
            ['P(X ≤ ' + x + ')', fmt(S.binomCdf(x, n, p), 4)],
            ['P(X ≥ ' + x + ')', fmt(1 - S.binomCdf(x - 1, n, p), 4)],
            ['E(X) = np', fmt(n * p)], ['Var = np(1−p)', fmt(n * p * (1 - p))],
          ]));
        } else if (kind === 'pois') {
          const lam = num(fields.lam, 1), x = Math.round(num(fields.x, 0));
          out.append(kv([
            ['P(X = ' + x + ')', fmt(S.poisPmf(x, lam), 6)],
            ['P(X ≤ ' + x + ')', fmt(S.poisCdf(x, lam), 4)],
            ['P(X ≥ ' + x + ')', fmt(1 - S.poisCdf(x - 1, lam), 4)],
            ['E(X) = Var = λ', fmt(lam)],
          ]));
        } else if (kind === 'hyper') {
          const N = Math.round(num(fields.N, 1)), K = Math.round(num(fields.K, 1)), n = Math.round(num(fields.n, 1)), x = Math.round(num(fields.x, 0));
          out.append(kv([
            ['P(X = ' + x + ')', fmt(S.hyperPmf(x, N, K, n), 6)],
            ['E(X) = nK/N', fmt(n * K / N)],
            ['Var', fmt(n * (K / N) * (1 - K / N) * ((N - n) / (N - 1)))],
          ]));
        } else if (kind === 'exp') {
          const lam = num(fields.lam, 1), x = num(fields.x, 1);
          out.append(kv([
            ['P(X ≤ ' + fmt(x) + ')', fmt(S.expCdf(x, lam), 4)],
            ['P(X ≥ ' + fmt(x) + ')', fmt(1 - S.expCdf(x, lam), 4)],
            ['E(X) = 1/λ', fmt(1 / lam)], ['Var = 1/λ²', fmt(1 / (lam * lam))],
          ]));
        } else {
          const a = num(fields.a, 0), b = num(fields.b, 1), x = num(fields.x, 0);
          out.append(kv([
            ['P(X ≤ ' + fmt(x) + ')', fmt(S.unifCdf(x, a, b), 4)],
            ['E(X) = (a+b)/2', fmt((a + b) / 2)],
            ['Var = (b−a)²/12', fmt(Math.pow(b - a, 2) / 12)],
            ['密度 1/(b−a)', fmt(1 / (b - a), 6)],
          ]));
        }
      } catch (e) { out.append(h('div', { class: 'callout bad' }, e.message)); }
    }
    sel.addEventListener('change', () => { kind = sel.value; build(); });
    wrap.append(h('div', { class: 'field' }, h('span', { class: 'field-label' }, '分布'), sel), params, out);
    build();
    return wrap;
  }

  /* ============ 计数 ============ */
  function toolComb() {
    const n = App.field('n', { type: 'number', value: 10, min: 0, step: 1 });
    const r = App.field('r', { type: 'number', value: 3, min: 0, step: 1 });
    const out = h('div', { class: 'mt2' });
    const run = () => {
      const N = Math.round(num(n, 0)), R = Math.round(num(r, 0));
      out.innerHTML = '';
      out.append(kv([
        ['n! ', fmt(S.fact(N), 0)],
        ['C(n, r) 组合', fmt(S.comb(N, R), 0)],
        ['P(n, r) 排列', fmt(S.perm(N, R), 0)],
        ['C(n, r) 的 ln', fmt(S.lnComb(N, R), 4)],
      ]));
    };
    [n, r].forEach(f => f.input.addEventListener('input', run));
    run();
    return h('div', null, h('div', { class: 'form-grid' }, n.wrap, r.wrap), out,
      h('div', { class: 'muted tiny mt1' }, '组合用于「不分顺序地选 r 个」；排列用于「有顺序」。'));
  }

  /* ============ 区间估计 ============ */
  function toolCI() {
    let mode = 'mean';
    const box = h('div');
    const out = h('div', { class: 'mt2' });
    const seg = App.seg([
      { value: 'mean', label: '均值 CI' }, { value: 'prop', label: '比例 CI' },
      { value: 'nmean', label: '样本量（均值）' }, { value: 'nprop', label: '样本量（比例）' },
    ], mode, v => { mode = v; build(); });
    function build() {
      box.innerHTML = '';
      const F = (label, val, hint) => App.field(label, { type: 'number', value: val, step: 'any', hint });
      const f = {};
      if (mode === 'mean') {
        Object.assign(f, { xbar: F('样本均值 x̄', 25), sd: F('样本标准差 s', 4), n: F('样本量 n', 25), conf: F('置信水平（0.95）', 0.95) });
        const kn = h('input', { type: 'checkbox' }); const lab = h('label', { class: 'row small', style: { gap: '.4rem' } }, kn, 'σ 已知（用 z）');
        Object.values(f).forEach(x => box.append(x.wrap));
        box.append(lab);
        const run = () => {
          const r = S.ciMean({ xbar: num(f.xbar, 0), sd: num(f.sd, 1), n: Math.max(2, Math.round(num(f.n, 2))), conf: num(f.conf, .95), sigmaKnown: kn.checked });
          out.innerHTML = '';
          out.append(kv([
            ['标准误 SE', fmt(r.se)],
            [`临界值 ${r.dist === 'z' ? 'z' : 't(' + r.df + ')'}`, fmt(r.crit)],
            ['误差限 ME', fmt(r.me)],
            ['下限', fmt(r.lo)], ['上限', fmt(r.hi)],
          ]), h('div', { class: 'muted tiny' }, `区间：${fmt(r.lo)} < μ < ${fmt(r.hi)}（${(num(f.conf, .95) * 100).toFixed(0)}% 置信）`));
        };
        Object.values(f).forEach(x => x.input.addEventListener('input', run));
        kn.addEventListener('change', run);
        run();
      } else if (mode === 'prop') {
        Object.assign(f, { phat: F('样本比例 p̂（0.35）', 0.35), n: F('样本量 n', 400), conf: F('置信水平（0.95）', 0.95) });
        Object.values(f).forEach(x => box.append(x.wrap));
        const run = () => {
          const r = S.ciProp({ phat: num(f.phat, .5), n: Math.max(2, Math.round(num(f.n, 2))), conf: num(f.conf, .95) });
          out.innerHTML = '';
          out.append(kv([['标准误 SE', fmt(r.se)], ['z 临界值', fmt(r.crit)], ['误差限 ME', fmt(r.me)], ['下限', fmt(r.lo)], ['上限', fmt(r.hi)]]));
        };
        Object.values(f).forEach(x => x.input.addEventListener('input', run));
        run();
      } else if (mode === 'nmean') {
        Object.assign(f, { sigma: F('总体标准差 σ', 12), E: F('允许误差 E', 2), conf: F('置信水平（0.95）', 0.95) });
        Object.values(f).forEach(x => box.append(x.wrap));
        const run = () => {
          const r = S.sampleSizeMean({ sigma: num(f.sigma, 1), E: num(f.E, 1), conf: num(f.conf, .95) });
          out.innerHTML = '';
          out.append(kv([['z 临界值', fmt(r.z)], ['未取整 n', fmt(r.raw, 4)], ['所需样本量（向上取整）', r.n]]));
        };
        Object.values(f).forEach(x => x.input.addEventListener('input', run));
        run();
      } else {
        Object.assign(f, { p: F('估计比例 p（保守用 0.5）', 0.5), E: F('允许误差 E（0.03）', 0.03), conf: F('置信水平（0.95）', 0.95) });
        Object.values(f).forEach(x => box.append(x.wrap));
        const run = () => {
          const r = S.sampleSizeProp({ p: num(f.p, .5), E: num(f.E, .03), conf: num(f.conf, .95) });
          out.innerHTML = '';
          out.append(kv([['z 临界值', fmt(r.z)], ['未取整 n', fmt(r.raw, 4)], ['所需样本量（向上取整）', r.n]]));
        };
        Object.values(f).forEach(x => x.input.addEventListener('input', run));
        run();
      }
    }
    build();
    return h('div', null, seg, h('div', { class: 'form-grid mt1' }, box), out);
  }

  /* ============ 假设检验 ============ */
  function toolTest() {
    let mode = 'mean';
    const box = h('div');
    const out = h('div', { class: 'mt2' });
    const seg = App.seg([{ value: 'mean', label: '均值（z/t）' }, { value: 'prop', label: '比例' }], mode, v => { mode = v; build(); });
    function build() {
      box.innerHTML = '';
      const F = (label, val, hint) => App.field(label, { type: 'number', value: val, step: 'any', hint });
      const alt = h('select', { class: 'input' },
        h('option', { value: 'two' }, '双侧 H₁: ≠'),
        h('option', { value: 'greater' }, '右尾 H₁: >'),
        h('option', { value: 'less' }, '左尾 H₁: <'));
      const alpha = h('select', { class: 'input' }, [0.01, 0.05, 0.10].map(a => h('option', { value: a, selected: a === 0.05 ? true : null }, String(a))));
      const f = {};
      const run = () => {
        out.innerHTML = '';
        try {
          if (mode === 'mean') {
            const r = S.testMean({ xbar: num(f.xbar, 0), mu0: num(f.mu0, 0), sd: num(f.sd, 1), n: Math.max(2, Math.round(num(f.n, 2))), sigmaKnown: f.known.checked, alt: alt.value, alpha: Number(alpha.value) });
            out.append(kv([
              ['标准误', fmt(r.se)],
              ['检验统计量 ' + r.dist, fmt(r.stat)],
              ['自由度', r.dist === 't' ? r.df : '—'],
              [`临界值（${alt.value === 'two' ? '双侧' : '单侧'} α=${alpha.value}）`, fmt(r.crit)],
              ['p 值', fmt(r.p, 4)],
              ['结论', r.reject ? '拒绝 H₀' : '不拒绝 H₀', r.reject ? 'hi' : ''],
            ], ), h('div', { class: 'callout ' + (r.reject ? 'good' : 'warn') }, r.reject ? '在 α=' + alpha.value + ' 下拒绝原假设（有统计证据支持 H₁）。' : '证据不足，不拒绝 H₀（注意：不等于证明 H₀ 为真）。'));
          } else {
            const r = S.testProp({ phat: num(f.phat, .5), n: Math.max(2, Math.round(num(f.n, 2))), p0: num(f.p0, .5), alt: alt.value, alpha: Number(alpha.value) });
            out.append(kv([
              ['标准误（用 p₀）', fmt(r.se)], ['z 统计量', fmt(r.stat)],
              ['临界值', fmt(r.crit)], ['p 值', fmt(r.p, 4)],
              ['结论', r.reject ? '拒绝 H₀' : '不拒绝 H₀', r.reject ? 'hi' : ''],
            ]), h('div', { class: 'callout ' + (r.reject ? 'good' : 'warn') }, r.reject ? '拒绝 H₀。' : '不拒绝 H₀。'));
          }
        } catch (e) { out.append(h('div', { class: 'callout bad' }, e.message)); }
      };
      if (mode === 'mean') {
        Object.assign(f, { xbar: F('样本均值 x̄', 52), mu0: F('H₀ 的 μ₀', 50), sd: F('样本标准差 s', 8), n: F('样本量 n', 36) });
        const cb = h('input', { type: 'checkbox' }); f.known = cb;
        Object.values(f).forEach(x => x !== cb && box.append(x.wrap));
        box.append(h('label', { class: 'row small', style: { gap: '.4rem' } }, cb, 'σ 已知（z 检验）'));
      } else {
        Object.assign(f, { phat: F('样本比例 p̂（0.42）', 0.42), p0: F('H₀ 的 p₀（0.35）', 0.35), n: F('样本量 n', 500) });
        Object.values(f).forEach(x => box.append(x.wrap));
      }
      box.append(h('div', { class: 'row', style: { gap: '1rem' } },
        h('label', { class: 'field' }, h('span', { class: 'field-label' }, '备择假设'), alt),
        h('label', { class: 'field' }, h('span', { class: 'field-label' }, '显著性水平 α'), alpha)));
      Object.values(f).forEach(x => x.input && x.input.addEventListener('input', run));
      alt.addEventListener('change', run); alpha.addEventListener('change', run);
      run();
    }
    build();
    return h('div', null, seg, h('div', { class: 'form-grid mt1' }, box), out);
  }

  /* ============ 回归 ============ */
  function toolReg() {
    const x = App.field('x 数据（逗号或空格分隔）', { textarea: true, value: '3, 5, 6, 8, 10, 12, 14', rows: 3 });
    const y = App.field('y 数据（数量与 x 相同）', { textarea: true, value: '12, 14, 15, 18, 21, 24, 27', rows: 3 });
    const x0 = App.field('预测点 x₀', { type: 'number', value: 9 });
    const conf = App.field('置信水平（0.95）', { type: 'number', value: 0.95 });
    const out = h('div', { class: 'mt2' });
    const run = () => {
      const xs = App.parseNums(x.input.value).nums, ys = App.parseNums(y.input.value).nums;
      out.innerHTML = '';
      if (xs.length !== ys.length || xs.length < 3) { out.append(h('div', { class: 'muted small' }, 'x 与 y 数量要相同且至少 3 对。')); return; }
      const fit = S.linreg(xs, ys);
      const ciM = S.regInterval(fit, num(x0, fit.xbar), num(conf, .95), 'mean');
      const pi = S.regInterval(fit, num(x0, fit.xbar), num(conf, .95), 'pred');
      out.append(kv([
        ['n', fit.n], ['x̄ / ȳ', fmt(fit.xbar) + ' / ' + fmt(fit.ybar)],
        ['斜率 b', fmt(fit.b), 'hi'], ['截距 a', fmt(fit.a)],
        ['回归方程', `ŷ = ${fmt(fit.a)} + ${fmt(fit.b)} x`],
        ['r（相关系数）', fmt(fit.r)], ['R²', fmt(fit.R2)],
        ['SST / SSR / SSE', `${fmt(fit.SST, 2)} / ${fmt(fit.SSR, 2)} / ${fmt(fit.SSE, 2)}`],
        ['回归标准误 sₑ', fmt(fit.s)], ['s_b', fmt(fit.seB)], ['t_b', fmt(fit.tB)],
        [`ŷ(x₀=${fmt(num(x0, 0))})`, fmt(ciM.y0)],
        ['均值 CI', `${fmt(ciM.lo)} ~ ${fmt(ciM.hi)}`],
        ['个别值 PI', `${fmt(pi.lo)} ~ ${fmt(pi.hi)}`],
      ]), h('div', { class: 'muted tiny mt1' }, '课程写法 y = a + bx；练习卷可能写 y = α + βx（α 对应 a，β 对应 b）。'));
    };
    [x, y, x0, conf].forEach(f => f.input.addEventListener('input', run));
    run();
    return h('div', null, h('div', { class: 'form-grid' }, x.wrap, y.wrap, x0.wrap, conf.wrap), out);
  }

  /* ============ 临界值 ============ */
  function toolCrit() {
    let kind = 'z';
    const sel = h('select', { class: 'input' }, [
      ['z', 'z（标准正态）'], ['t', 't 分布'], ['chi2', 'χ² 分布'], ['f', 'F 分布'],
    ].map(([v, l]) => h('option', { value: v }, l)));
    const box = h('div', { class: 'form-grid mt1' });
    const out = h('div', { class: 'mt2' });
    let f = {};
    function build() {
      box.innerHTML = ''; f = {};
      const F = (label, val, step = 'any') => { const x = App.field(label, { type: 'number', value: val, step }); f[Object.keys(f).length] = x; box.append(x.wrap); return x; };
      if (kind === 'z') { f.alpha = F('α（0.05）', 0.05); f.tails = F('尾数 1 或 2', 2, 1); }
      else if (kind === 't') { f.alpha = F('α（0.05）', 0.05); f.df = F('自由度 df', 24, 1); f.tails = F('尾数 1 或 2', 2, 1); }
      else if (kind === 'chi2') { f.p = F('上侧概率 p（0.05）', 0.05); f.df = F('自由度 df', 10, 1); }
      else { f.p = F('上侧概率 p（0.05）', 0.05); f.d1 = F('分子 df₁', 3, 1); f.d2 = F('分母 df₂', 20, 1); }
      box.querySelectorAll('input').forEach(i => i.addEventListener('input', run));
      run();
    }
    function run() {
      out.innerHTML = '';
      try {
        if (kind === 'z') out.append(kv([['临界值 z', fmt(S.zCrit(num(f.alpha, .05), Math.round(num(f.tails, 2))))]]));
        else if (kind === 't') out.append(kv([['临界值 t', fmt(S.tCrit(num(f.alpha, .05), Math.round(num(f.df, 1)), Math.round(num(f.tails, 2))))]]));
        else if (kind === 'chi2') out.append(kv([['χ² 临界值', fmt(S.chi2Inv(1 - num(f.p, .05), Math.round(num(f.df, 1))))]]));
        else out.append(kv([['F 临界值', fmt(S.fInv(1 - num(f.p, .05), Math.round(num(f.d1, 1)), Math.round(num(f.d2, 1))))]]));
      } catch (e) { out.append(h('div', { class: 'callout bad' }, e.message)); }
    }
    sel.addEventListener('change', () => { kind = sel.value; build(); });
    build();
    return h('div', null, h('div', { class: 'field', style: { maxWidth: '260px' } }, h('span', { class: 'field-label' }, '分布'), sel), box, out);
  }

  const BUILDERS = { desc: toolDesc, dist: toolDist, comb: toolComb, ci: toolCI, test: toolTest, reg: toolReg, crit: toolCrit };

  App.views.tools = function (args, query) {
    const page = h('div', { class: 'page' });
    const cur = query.t || 'desc';
    const tool = TOOLS.find(t => t.id === cur) || TOOLS[0];

    page.append(h('h1', null, '辅助工具'),
      h('p', { class: 'muted' }, '通用数值与统计辅助工具：适合做概念评分模型复算、市场调研数据核对与量化练习。CLA9003 期末核心仍在框架论述与案例分析，涉及评分表加权与汇总时务必写清得分步骤。'));

    page.append(h('div', { class: 'chips mt1' }, TOOLS.map(t =>
      h('a', { class: 'chip' + (t.id === tool.id ? ' on' : ''), href: '#/tools?t=' + t.id }, t.name))));

    page.append(h('div', { class: 'card mt2' },
      h('div', { class: 'row between' }, h('h2', { class: 'mb0' }, tool.name), h('span', { class: 'muted small' }, tool.hint)),
      h('div', { class: 'mt2' }, BUILDERS[tool.id]())));

    page.append(h('div', { class: 'callout note mt2' }, '说明：此处按高精度算法实时计算，核对评分表或数据练习时仍请写明计算过程。'));
    return page;
  };

  UI.tools = TOOLS;
})();