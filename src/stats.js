/* CLA9003 复习网页 — 辅助统计函数库
 * 浏览器里是全局变量 S；Node 里可 require() 使用（供出题/核对答案）。
 * 精度：normCdf 采用 Hart(1968)/West 算法（约 1e-14）；normInv 用 Acklam 初值 + Halley 修正；
 * t/F 分布用正则化不完全 Beta（连分式），chi² 用不完全 Gamma。
 */
(function (root, factory) {
  const lib = factory();
  if (typeof module === 'object' && module.exports) module.exports = lib;
  else root.S = lib;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const S = {};

  /* ---------------- 基本描述统计 ---------------- */
  S.sum = a => a.reduce((s, v) => s + v, 0);
  S.mean = a => S.sum(a) / a.length;
  S.sorted = a => a.slice().sort((x, y) => x - y);
  S.median = a => {
    const s = S.sorted(a), n = s.length;
    return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  };
  /** 众数：返回出现次数最多的所有值；若每个值都只出现一次，返回 [] */
  S.modes = a => {
    const m = new Map();
    a.forEach(v => m.set(v, (m.get(v) || 0) + 1));
    let max = 0;
    m.forEach(c => { if (c > max) max = c; });
    if (max <= 1) return [];
    return [...m.entries()].filter(([, c]) => c === max).map(([v]) => v).sort((x, y) => x - y);
  };
  S.ss = a => { const m = S.mean(a); return a.reduce((s, v) => s + (v - m) * (v - m), 0); };
  S.variance = (a, sample = true) => S.ss(a) / (sample ? a.length - 1 : a.length);
  S.sd = (a, sample = true) => Math.sqrt(S.variance(a, sample));
  S.range = a => Math.max(...a) - Math.min(...a);
  S.cv = (a, sample = true) => S.sd(a, sample) / S.mean(a);
  S.zScores = (a, sample = true) => { const m = S.mean(a), s = S.sd(a, sample); return a.map(v => (v - m) / s); };

  /** 课程/教材(Levine)的四分位规则：位置 = q(n+1)/4；整数取该位置；.5 取相邻两数平均；其它四舍五入到最近位置 */
  S.quartileCourse = (a, q) => {
    const s = S.sorted(a), n = s.length;
    const pos = q * (n + 1) / 4;
    const at = k => s[Math.min(Math.max(k, 1), n) - 1];
    const frac = pos - Math.floor(pos);
    if (Math.abs(frac) < 1e-9) return { value: at(Math.round(pos)), pos, rule: 'integer' };
    if (Math.abs(frac - 0.5) < 1e-9) return { value: (at(Math.floor(pos)) + at(Math.ceil(pos))) / 2, pos, rule: 'half' };
    return { value: at(Math.round(pos)), pos, rule: 'round' };
  };
  /** 线性插值分位数：method 'exc' = Excel QUARTILE.EXC/PERCENTILE.EXC（位置 p(n+1)），'inc' = QUARTILE.INC（位置 1+p(n-1)） */
  S.quantileInterp = (a, p, method = 'exc') => {
    const s = S.sorted(a), n = s.length;
    let pos = method === 'inc' ? 1 + p * (n - 1) : p * (n + 1);
    pos = Math.min(Math.max(pos, 1), n);
    const lo = Math.floor(pos), hi = Math.ceil(pos);
    return s[lo - 1] + (pos - lo) * (s[hi - 1] - s[lo - 1]);
  };
  S.fiveNumber = a => {
    const s = S.sorted(a);
    return { min: s[0], q1: S.quartileCourse(a, 1).value, median: S.median(a), q3: S.quartileCourse(a, 3).value, max: s[s.length - 1] };
  };
  S.cov = (x, y, sample = true) => {
    const mx = S.mean(x), my = S.mean(y);
    let s = 0;
    for (let i = 0; i < x.length; i++) s += (x[i] - mx) * (y[i] - my);
    return s / (sample ? x.length - 1 : x.length);
  };
  S.corr = (x, y) => S.cov(x, y) / (S.sd(x) * S.sd(y));
  /** 几何平均收益率：[(1+r1)...(1+rn)]^(1/n) - 1，r 用小数（0.05 = 5%） */
  S.geoMeanReturn = r => Math.pow(r.reduce((p, v) => p * (1 + v), 1), 1 / r.length) - 1;
  S.geoMean = a => Math.exp(S.mean(a.map(Math.log)));

  /* ---------------- 组合计数 ---------------- */
  S.fact = n => { if (n < 0 || !Number.isInteger(n)) return NaN; if (n > 170) return Infinity; let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
  S.comb = (n, r) => {
    if (r < 0 || r > n) return 0;
    r = Math.min(r, n - r);
    let res = 1;
    for (let i = 1; i <= r; i++) res = res * (n - r + i) / i;
    return res < 9e15 ? Math.round(res) : res;
  };
  S.perm = (n, r) => { if (r < 0 || r > n) return 0; let res = 1; for (let i = 0; i < r; i++) res *= (n - i); return res; };

  /* ---------------- 特殊函数 ---------------- */
  const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  S.lnGamma = function lnGamma(z) {
    if (z < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * z))) - lnGamma(1 - z);
    z -= 1;
    let x = LANCZOS[0];
    for (let i = 1; i < 9; i++) x += LANCZOS[i] / (z + i);
    const t = z + 7.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  };
  S.lnFact = n => (n < 2 ? 0 : S.lnGamma(n + 1));
  S.lnComb = (n, r) => S.lnFact(n) - S.lnFact(r) - S.lnFact(n - r);

  function betacf(a, b, x) {
    const MAXIT = 500, EPS = 1e-16, FPMIN = 1e-300;
    const qab = a + b, qap = a + 1, qam = a - 1;
    let c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= MAXIT; m++) {
      const m2 = 2 * m;
      let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return h;
  }
  /** 正则化不完全 Beta 函数 I_x(a,b) */
  S.betai = (a, b, x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(S.lnGamma(a + b) - S.lnGamma(a) - S.lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (x < (a + 1) / (a + b + 2)) return bt * betacf(a, b, x) / a;
    return 1 - bt * betacf(b, a, 1 - x) / b;
  };
  /** 正则化下不完全 Gamma 函数 P(a,x) */
  S.gammp = (a, x) => {
    if (x <= 0) return 0;
    const lead = -x + a * Math.log(x) - S.lnGamma(a);
    if (x < a + 1) {
      let ap = a, sum = 1 / a, del = sum;
      for (let n = 1; n < 1000; n++) { ap += 1; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-16) break; }
      return sum * Math.exp(lead);
    }
    let b = x + 1 - a, c = 1 / 1e-300, d = 1 / b, h = d;
    for (let i = 1; i < 1000; i++) {
      const an = -i * (i - a);
      b += 2;
      d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < 1e-16) break;
    }
    return 1 - Math.exp(lead) * h;
  };

  /* ---------------- 正态分布 ---------------- */
  S.normPdf = (x, mu = 0, sigma = 1) => { const z = (x - mu) / sigma; return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI)); };
  /** 标准正态 CDF Φ(z)（Hart 1968 / West 2005，双精度） */
  S.normCdf = (x, mu = 0, sigma = 1) => {
    x = (x - mu) / sigma;
    const z = Math.abs(x);
    let c;
    if (z > 37) c = 0;
    else {
      const e = Math.exp(-z * z / 2);
      if (z < 7.07106781186547) {
        let n = 3.52624965998911e-02 * z + 0.700383064443688;
        n = n * z + 6.37396220353165; n = n * z + 33.912866078383; n = n * z + 112.079291497871;
        n = n * z + 221.213596169931; n = n * z + 220.206867912376;
        let d = 8.83883476483184e-02 * z + 1.75566716318264;
        d = d * z + 16.064177579207; d = d * z + 86.7807322029461; d = d * z + 296.564248779674;
        d = d * z + 637.333633378831; d = d * z + 793.826512519948; d = d * z + 440.413735824752;
        c = e * n / d;
      } else {
        let f = z + 0.65;
        f = z + 4 / f; f = z + 3 / f; f = z + 2 / f; f = z + 1 / f;
        c = e / f / 2.506628274631;
      }
    }
    return x <= 0 ? c : 1 - c;
  };
  /** 标准正态分位数 Φ⁻¹(p) */
  S.normInv = (p, mu = 0, sigma = 1) => {
    if (p <= 0) return -Infinity;
    if (p >= 1) return Infinity;
    const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    const plow = 0.02425, phigh = 1 - plow;
    let q, r, x;
    if (p < plow) {
      q = Math.sqrt(-2 * Math.log(p));
      x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    } else if (p <= phigh) {
      q = p - 0.5; r = q * q;
      x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    } else {
      q = Math.sqrt(-2 * Math.log(1 - p));
      x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    for (let k = 0; k < 2; k++) { // Halley 修正
      const e = S.normCdf(x) - p;
      const u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2);
      x = x - u / (1 + x * u / 2);
    }
    return mu + sigma * x;
  };
  /** 查表式 Φ：z 先四舍五入到两位小数（模拟查 Z 表） */
  S.phiTable = z => S.normCdf(Math.round(z * 100) / 100);

  /* ---------------- t 分布 ---------------- */
  S.tPdf = (t, df) => {
    if (!isFinite(df)) return S.normPdf(t);
    return Math.exp(S.lnGamma((df + 1) / 2) - S.lnGamma(df / 2)) / Math.sqrt(df * Math.PI) * Math.pow(1 + t * t / df, -(df + 1) / 2);
  };
  S.tCdf = (t, df) => {
    if (!isFinite(df) || df > 1e7) return S.normCdf(t);
    if (t === 0) return 0.5;
    const x = df / (df + t * t);
    const tail = 0.5 * S.betai(df / 2, 0.5, x);
    return t > 0 ? 1 - tail : tail;
  };
  /** t 分布下侧分位数：返回 t 使 P(T ≤ t) = p */
  S.tInv = (p, df) => {
    if (p <= 0) return -Infinity;
    if (p >= 1) return Infinity;
    if (!isFinite(df) || df > 1e7) return S.normInv(p);
    if (p === 0.5) return 0;
    let lo = -1, hi = 1;
    while (S.tCdf(lo, df) > p) lo *= 2;
    while (S.tCdf(hi, df) < p) hi *= 2;
    for (let i = 0; i < 300; i++) {
      const mid = (lo + hi) / 2;
      if (S.tCdf(mid, df) < p) lo = mid; else hi = mid;
      if (hi - lo < 1e-13 * Math.max(1, Math.abs(mid))) break;
    }
    return (lo + hi) / 2;
  };

  /* ---------------- χ² 与 F ---------------- */
  S.chi2Pdf = (x, k) => {
    if (x < 0) return 0;
    if (x === 0) return k < 2 ? Infinity : k === 2 ? 0.5 : 0;
    return Math.exp((k / 2 - 1) * Math.log(x) - x / 2 - (k / 2) * Math.log(2) - S.lnGamma(k / 2));
  };
  S.chi2Cdf = (x, k) => S.gammp(k / 2, x / 2);
  S.chi2Inv = (p, k) => invertMonotone(x => S.chi2Cdf(x, k), p, 0, Math.max(10, k * 3));
  S.fPdf = (x, d1, d2) => {
    if (x <= 0) return 0;
    return Math.exp(0.5 * (d1 * Math.log(d1 * x) + d2 * Math.log(d2) - (d1 + d2) * Math.log(d1 * x + d2)) - Math.log(x)
      - (S.lnGamma(d1 / 2) + S.lnGamma(d2 / 2) - S.lnGamma((d1 + d2) / 2)));
  };
  S.fCdf = (x, d1, d2) => (x <= 0 ? 0 : S.betai(d1 / 2, d2 / 2, d1 * x / (d1 * x + d2)));
  S.fInv = (p, d1, d2) => invertMonotone(x => S.fCdf(x, d1, d2), p, 0, 10);
  function invertMonotone(cdf, p, lo, hi) {
    if (p <= 0) return lo;
    if (p >= 1) return Infinity;
    while (cdf(hi) < p) hi *= 2;
    for (let i = 0; i < 300; i++) {
      const mid = (lo + hi) / 2;
      if (cdf(mid) < p) lo = mid; else hi = mid;
      if (hi - lo < 1e-13 * Math.max(1, mid)) break;
    }
    return (lo + hi) / 2;
  }

  /* ---------------- 离散分布 ---------------- */
  S.binomPmf = (x, n, p) => {
    if (x < 0 || x > n || !Number.isInteger(x)) return 0;
    if (p === 0) return x === 0 ? 1 : 0;
    if (p === 1) return x === n ? 1 : 0;
    return Math.exp(S.lnComb(n, x) + x * Math.log(p) + (n - x) * Math.log(1 - p));
  };
  S.binomCdf = (x, n, p) => { if (x < 0) return 0; if (x >= n) return 1; let s = 0; for (let k = 0; k <= Math.floor(x); k++) s += S.binomPmf(k, n, p); return Math.min(1, s); };
  S.poisPmf = (x, lam) => {
    if (x < 0 || !Number.isInteger(x)) return 0;
    if (lam === 0) return x === 0 ? 1 : 0;
    return Math.exp(-lam + x * Math.log(lam) - S.lnFact(x));
  };
  S.poisCdf = (x, lam) => { if (x < 0) return 0; let s = 0; for (let k = 0; k <= Math.floor(x); k++) s += S.poisPmf(k, lam); return Math.min(1, s); };
  S.hyperPmf = (x, N, K, n) => {
    if (x < Math.max(0, n - (N - K)) || x > Math.min(n, K)) return 0;
    return Math.exp(S.lnComb(K, x) + S.lnComb(N - K, n - x) - S.lnComb(N, n));
  };
  S.geomPmf = (x, p) => (x < 1 ? 0 : Math.pow(1 - p, x - 1) * p); // 第 x 次才首次成功

  /* ---------------- 连续分布 ---------------- */
  S.unifPdf = (x, a, b) => (x < a || x > b ? 0 : 1 / (b - a));
  S.unifCdf = (x, a, b) => (x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a));
  S.expPdf = (x, lam) => (x < 0 ? 0 : lam * Math.exp(-lam * x));
  S.expCdf = (x, lam) => (x <= 0 ? 0 : 1 - Math.exp(-lam * x));

  /* ---------------- 临界值 ---------------- */
  /** tails = 1 或 2 */
  S.zCrit = (alpha, tails = 2) => S.normInv(1 - alpha / tails);
  S.tCrit = (alpha, df, tails = 2) => S.tInv(1 - alpha / tails, df);

  /* ---------------- 区间估计 ---------------- */
  S.ciMean = ({ xbar, sd, n, conf = 0.95, sigmaKnown = false }) => {
    const alpha = 1 - conf;
    const df = n - 1;
    const crit = sigmaKnown ? S.zCrit(alpha, 2) : S.tCrit(alpha, df, 2);
    const se = sd / Math.sqrt(n);
    const me = crit * se;
    return { alpha, df, crit, se, me, lo: xbar - me, hi: xbar + me, dist: sigmaKnown ? 'z' : 't' };
  };
  S.ciProp = ({ phat, n, conf = 0.95 }) => {
    const alpha = 1 - conf, crit = S.zCrit(alpha, 2);
    const se = Math.sqrt(phat * (1 - phat) / n), me = crit * se;
    return { alpha, crit, se, me, lo: phat - me, hi: phat + me };
  };
  S.sampleSizeMean = ({ sigma, E, conf = 0.95 }) => {
    const z = S.zCrit(1 - conf, 2), raw = Math.pow(z * sigma / E, 2);
    return { z, raw, n: Math.ceil(raw - 1e-9) };
  };
  S.sampleSizeProp = ({ p = 0.5, E, conf = 0.95 }) => {
    const z = S.zCrit(1 - conf, 2), raw = z * z * p * (1 - p) / (E * E);
    return { z, raw, n: Math.ceil(raw - 1e-9) };
  };

  /* ---------------- 假设检验 ---------------- */
  /** alt: 'two' | 'greater' | 'less' */
  S.pValue = (stat, alt, cdf) => {
    if (alt === 'greater') return 1 - cdf(stat);
    if (alt === 'less') return cdf(stat);
    return 2 * (1 - cdf(Math.abs(stat)));
  };
  S.testMean = ({ xbar, mu0, sd, n, sigmaKnown = false, alt = 'two', alpha = 0.05 }) => {
    const se = sd / Math.sqrt(n), stat = (xbar - mu0) / se, df = n - 1;
    const cdf = sigmaKnown ? S.normCdf : (v => S.tCdf(v, df));
    const tails = alt === 'two' ? 2 : 1;
    const crit = sigmaKnown ? S.zCrit(alpha, tails) : S.tCrit(alpha, df, tails);
    const p = S.pValue(stat, alt, cdf);
    const reject = alt === 'two' ? Math.abs(stat) >= crit : alt === 'greater' ? stat >= crit : stat <= -crit;
    return { se, stat, df, crit, p, reject, dist: sigmaKnown ? 'z' : 't', tails };
  };
  S.testProp = ({ phat, n, p0, alt = 'two', alpha = 0.05 }) => {
    const se = Math.sqrt(p0 * (1 - p0) / n), stat = (phat - p0) / se;
    const tails = alt === 'two' ? 2 : 1, crit = S.zCrit(alpha, tails);
    const p = S.pValue(stat, alt, S.normCdf);
    const reject = alt === 'two' ? Math.abs(stat) >= crit : alt === 'greater' ? stat >= crit : stat <= -crit;
    return { se, stat, crit, p, reject, tails };
  };
  /** 配对 t 检验：d = x1 - x2 */
  S.pairedT = ({ x1, x2, alt = 'two', alpha = 0.05, mu0 = 0 }) => {
    const d = x1.map((v, i) => v - x2[i]);
    const n = d.length, dbar = S.mean(d), sd = S.sd(d);
    const r = S.testMean({ xbar: dbar, mu0, sd, n, sigmaKnown: false, alt, alpha });
    return Object.assign(r, { d, dbar, sdd: sd, n });
  };

  /* ---------------- 简单线性回归 y = a + b x ---------------- */
  S.linreg = (x, y) => {
    const n = x.length, xbar = S.mean(x), ybar = S.mean(y);
    let Sxx = 0, Syy = 0, Sxy = 0, sumX2 = 0;
    for (let i = 0; i < n; i++) {
      Sxx += (x[i] - xbar) ** 2; Syy += (y[i] - ybar) ** 2; Sxy += (x[i] - xbar) * (y[i] - ybar); sumX2 += x[i] * x[i];
    }
    const b = Sxy / Sxx, a = ybar - b * xbar;
    const yhat = x.map(v => a + b * v), resid = y.map((v, i) => v - yhat[i]);
    const SST = Syy, SSE = resid.reduce((s, e) => s + e * e, 0), SSR = SST - SSE;
    const df = n - 2, s = Math.sqrt(SSE / df);
    const seB = s / Math.sqrt(Sxx), seA = s * Math.sqrt(sumX2 / (n * Sxx));
    const r = Sxy / Math.sqrt(Sxx * Syy);
    return {
      n, xbar, ybar, Sxx, Syy, Sxy, sumX2, b, a, yhat, resid, SST, SSE, SSR, R2: SSR / SST, r, df, s,
      MSE: SSE / df, MSR: SSR, F: SSR / (SSE / df), seB, seA, tB: b / seB, tA: a / seA,
    };
  };
  /** 回归区间：type 'mean'（均值置信区间）或 'pred'（个别值预测区间） */
  S.regInterval = (fit, x0, conf = 0.95, type = 'mean') => {
    const t = S.tCrit(1 - conf, fit.df, 2), y0 = fit.a + fit.b * x0;
    const k = (type === 'pred' ? 1 : 0) + 1 / fit.n + (x0 - fit.xbar) ** 2 / fit.Sxx;
    const me = t * fit.s * Math.sqrt(k);
    return { t, y0, k, me, lo: y0 - me, hi: y0 + me };
  };

  /* ---------------- 数字格式 ---------------- */
  S.round = (x, d = 4) => {
    if (!isFinite(x)) return x;
    const f = Math.pow(10, d);
    return Math.round((x + Math.sign(x) * Number.EPSILON * Math.abs(x)) * f) / f;
  };
  /** 四舍五入到 d 位并去掉多余的 0；-0 显示为 0 */
  S.fmt = (x, d = 4) => {
    if (x === Infinity) return '∞';
    if (x === -Infinity) return '−∞';
    if (typeof x !== 'number' || isNaN(x)) return '—';
    let v = S.round(x, d);
    if (Object.is(v, -0)) v = 0;
    if (Math.abs(v) >= 1e9 || (Math.abs(v) > 0 && Math.abs(v) < Math.pow(10, -d))) return x.toExponential(3);
    let s = v.toFixed(d);
    if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s;
  };
  S.fix = (x, d = 4) => (isFinite(x) ? S.round(x, d).toFixed(d) : S.fmt(x, d));
  S.pct = (x, d = 2) => S.fmt(x * 100, d) + '%';

  /* ---------------- 随机数（可设种子，出题用） ---------------- */
  S.rng = seed => {
    let a = (seed >>> 0) || 0x9e3779b9;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  S.randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  S.randStep = (rng, lo, hi, step) => { const k = Math.floor((hi - lo) / step); return S.round(lo + step * S.randInt(rng, 0, k), 6); };
  S.pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
  S.randNormal = rng => { let u = 0, v = 0; while (u === 0) u = rng(); while (v === 0) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  return S;
});
