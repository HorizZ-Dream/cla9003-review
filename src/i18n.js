/* CLA9003 复习站 — 双语层
 * 语言：'both'（英文正文 + 中文小字 + 中文界面，默认）、'en'（全英文）、'zh'（全中文）
 * 内容翻译来自 content/zh/*.zh.json，由 build.cjs 合并进 DATA.zh（英文原句 → 中文）。
 */
(function () {
  'use strict';
  const App = window.App;
  const D = () => window.DATA || {};
  const hasZh = s => /[\u4e00-\u9fff]/.test(s);

  /* ---------------- 语言状态 ---------------- */
  const LANGS = ['both', 'en', 'zh'];
  App.lang = App.store.get('lang', 'both');
  if (!LANGS.includes(App.lang)) App.lang = 'both';
  App.isZh = () => App.lang === 'zh';

  /** 静态壳文案（顶部导航与页脚）随语言切换 */
  function syncShellLang() {
    const isEn = App.lang === 'en';
    const navMap = {
      home: 'Home', types: 'Types', formulas: 'Frameworks', flashcards: 'Cards',
      practice: 'Practice', papers: 'Papers', tools: 'Tools', progress: 'Progress', plan: 'Plan',
    };
    document.querySelectorAll('.nav a[data-view]').forEach(a => {
      if (!a.dataset.zh) a.dataset.zh = a.textContent;
      a.textContent = isEn ? (navMap[a.dataset.view] || a.dataset.zh) : a.dataset.zh;
    });
    const brandB = document.querySelector('.brand-text b');
    if (brandB) {
      if (!brandB.dataset.zh) brandB.dataset.zh = brandB.textContent;
      brandB.textContent = isEn ? 'CLA9003 Exam Sprint' : brandB.dataset.zh;
    }
    const skip = document.querySelector('a.skip');
    if (skip) {
      if (!skip.dataset.zh) skip.dataset.zh = skip.textContent;
      skip.textContent = isEn ? 'Skip to content' : skip.dataset.zh;
    }
    const footIn = document.querySelector('.foot-in');
    if (footIn) {
      if (!footIn.dataset.zhHtml) footIn.dataset.zhHtml = footIn.innerHTML;
      footIn.innerHTML = isEn
        ? '<div><b>CLA9003 Innovation in Practice</b> · Runs locally in your browser; progress never leaves this device. '
          + '<span class="muted">Past papers and course materials belong to Lingnan University and course instructors; this site is for personal revision only and does not host original PDFs.</span></div>'
          + '<div class="muted small">Shortcuts: <kbd>/</kbd> or <kbd>Ctrl</kbd>+<kbd>K</kbd> search · <kbd>Esc</kbd> close dialog · <a href="#/about">About &amp; usage</a></div>'
        : footIn.dataset.zhHtml;
    }
  }

  App.applyLang = function () {
    document.documentElement.setAttribute('data-lang', App.lang);
    document.documentElement.lang = App.lang === 'en' ? 'en' : 'zh-CN';
    const b = document.getElementById('btn-lang');
    if (b) {
      b.textContent = App.lang === 'both' ? 'EN+中' : App.lang === 'en' ? 'EN' : '中';
      b.title = App.lang === 'both'
        ? '中英对照：英文正文 + 中文小字（点击切换）'
        : App.lang === 'en'
          ? 'English only (click to switch)'
          : '仅中文（点击切换）';
    }
    syncShellLang();
  };
  App.setLang = function (l) { App.lang = l; App.store.set('lang', l); App.applyLang(); App.render(); };
  App.cycleLang = function () { App.setLang(LANGS[(LANGS.indexOf(App.lang) + 1) % LANGS.length]); };

  /** 二元字符串：中文时返回 zh，否则返回 en */
  App.L = (zh, en) => (App.lang === 'zh' ? zh : en);

  /* ---------------- 内容翻译 ---------------- */
  App.tr = function (s) {
    const dict = D().i18n;
    if (!dict || s == null) return null;
    const k = String(s);
    return Object.prototype.hasOwnProperty.call(dict, k) ? dict[k] : null;
  };

  /** 把中文全角标点换成英文标点（公式段 $...$ 内不动） */
  App.enPunct = function (s) {
    const parts = String(s == null ? '' : s).split(/(\$\$[\s\S]+?\$\$|\$[^$]+?\$)/g);
    const map = { '，': ', ', '、': ', ', '；': '; ', '：': ': ', '（': ' (', '）': ') ', '。': '. ', '！': '! ', '？': '? ', '“': '"', '”': '"', '‘': "'", '’': "'", '《': '"', '》': '"' };
    return parts.map((p, k) => (k % 2 ? p : p.replace(/[，、；：（）。“”‘’《》！？]/g, ch => map[ch] || ch))).join('');
  };

  /** 中文字典：英文原句 → 中文（本课程内容为英文） */
  App.zhTr = function (s) {
    const dict = (window.DATA && window.DATA.zh) || null;
    if (!dict || s == null) return null;
    const k = String(s);
    return Object.prototype.hasOwnProperty.call(dict, k) ? dict[k] : null;
  };

  /** 取当前语言的一句话（不生成双语块，适合卡片摘要/搜索） */
  App.pick = function (s) {
    if (s == null) return '';
    s = String(s);
    if (App.lang === 'zh') return App.zhTr(s) || App.tr(s) || s;
    return App.tr(s) || s;
  };

  /** 正文：英文优先，中文辅助（both 模式下英文在上、中文小字在下；原文已含中文时不重复叠加） */
  App.bmd = function (s) {
    if (s == null) return '';
    s = String(s);
    const en = App.tr(s), zh = App.zhTr(s);
    if (App.lang === 'zh') return App.md(zh || s);
    if (App.lang === 'en') return App.md(en || s);
    const primary = en || s;
    const secondary = en ? s : (zh && zh !== s && !hasZh(s) ? zh : null);
    if (!secondary) return App.md(primary);
    return `<div class="bi"><div class="bi-en">${App.md(primary)}</div><div class="bi-zh">${App.md(secondary)}</div></div>`;
  };

  /** 标题/行内标签：英文 + 小号中文 */
  App.bt = function (s) {
    if (s == null) return '';
    s = String(s);
    const en = App.tr(s), zh = App.zhTr(s);
    if (App.lang === 'zh') return App.md(zh || s);
    if (App.lang === 'en') return App.md(en || s);
    const primary = en || s;
    const secondary = en ? s : (zh && zh !== s && !hasZh(s) ? zh : null);
    if (!secondary) return App.md(primary);
    return `${App.md(primary)} <span class="zh-alt">${App.md(secondary)}</span>`;
  };

  /* ---------------- UI 文案（中文界面 → 英文模式） ---------------- */
  const UI_EN = {
    // 导航 / 外壳
    '首页': 'Home', '题型': 'Types', '知识点': 'Topics', '框架': 'Frameworks', '公式': 'Frameworks', '闪卡': 'Flashcards',
    '刷题': 'Practice', '试卷': 'Papers', '工具': 'Tools', '进度': 'Progress', '计划': 'Plan',
    'CLA9003 考前复习': 'CLA9003 Exam Sprint',
    '跳到正文': 'Skip to content',
    '搜索（Ctrl+K 或 /）': 'Search (Ctrl+K or /)',
    '切换深色/浅色': 'Toggle theme',
    '菜单': 'Menu', '回到首页': 'Home', '主导航': 'Main navigation',
    '关于与使用说明': 'About & usage',
    '快捷键：按 / 或 Ctrl+K 可随时搜框架、术语和真题': 'Tip: press / or Ctrl+K anytime to search frameworks, terms, and past questions.',
    // 搜索
    '搜索知识点、框架、术语、真题、工具…（例如：SIT、NPD、Sternberg、Scoring）': 'Search topics, frameworks, terms, past Qs… (e.g. SIT, NPD, Sternberg, Scoring)',
    '输入关键词搜索全站（↑↓ 选择，Enter 直达，Esc 关闭）。': 'Type to search across the site (↑↓ pick, Enter open, Esc close).',
    '没有匹配结果，换个英文缩写或更短的关键词试试。': 'No matches — try an abbreviation or a shorter keyword.',
    // 通用按钮与标签
    '全部': 'All', '全部主题': 'All topics', '全部 →': 'All →', '开始': 'Start', '保存': 'Save',
    '关闭': 'Close', '取消': 'Cancel', '确定': 'OK', '请确认': 'Please confirm', '打印': 'Print',
    '复制 TeX': 'Copy TeX', '复制按键': 'Copy keys', '按键流水': 'Keystrokes', '防错：': 'Tip: ', '已复制': 'Copied', '看解析': 'Show solution', '对答案': 'Check',
    '跳过': 'Skip', '下一题 →': 'Next →', '看结果': 'See results', '再来一组': 'Another set',
    '重做': 'Redo', '移除': 'Remove', '清空': 'Clear', '导入进度': 'Import', '导出进度': 'Export',
    '清空记录': 'Reset data', '标记已掌握': 'Mark mastered', '✓ 已掌握': '✓ Mastered',
    '已取消标记': 'Unmarked', '已标记掌握': 'Marked as mastered',
    '展开步骤与答案': 'Show steps & answer', '收起': 'Collapse',
    '显示答案与过程': 'Show answer & steps', '收起答案': 'Hide answer',
    '全部展开': 'Expand all', '全部收起': 'Collapse all',
    '刷本主题题': 'Drill this topic', '做 10 题': 'Take 10-Q check', '测 10 道题': 'Take 10-Q check',
    '刷本主题闪卡': 'Topic flashcards', '速过闪卡': 'Quick flashcards', '去学下一节': 'Next section',
    '开始刷题': 'Start practice', '复习计划': 'Study plan', '框架速查': 'Frameworks',
    '历年试卷': 'Past Papers', '错题本': 'Mistake log', '随机 10 题': '10 random Qs',
    '8 道单选': '8 MCQs', '调整计划 →': 'Edit plan →',
    '判断': 'T/F', '单选': 'MCQ', '数值': 'Num', '论述': 'Essay', '案例分析': 'Case', '难': 'Exam',
    '正确 True': 'True', '错误 False': 'False', '输入数值': 'Enter value',
    '精解': 'Worked', '官方': 'Official', '试卷题': 'Past Q', '题': 'Drill', '术语': 'Term',
    // 首页
    'CLA9003 创新实践 · 考前冲刺': 'CLA9003 Innovation in Practice · Exam Sprint',
    '2 小时、100 分：Section 1 三道论述题（50 分）+ Section 2 两个案例分析（50 分），6 题全必答。直接从 16 个高频题型切入，边看真题拆解边练手。':
      '2-hour, 100-mark closed-book final: Section 1 (3 essays, 50 marks) + Section 2 (2 case studies, 50 marks), all 6 compulsory. Start with the 16 recurring question types and worked past papers.',
    '已到考试时间': 'Exam time passed',
    '（可在「计划」页修改考期）': ' (update your exam date in Plan)',
    '闭卷 120 分钟 · 100 分 · Section 1 论述题 + Section 2 案例分析':
      'Closed-book 120 min · 100 marks · Section 1 Essays + Section 2 Case Studies',
    '天': 'd', '小时': 'h', '分': 'm',
    '距期末考试': 'Until final', '知识点进度': 'Sections mastered', '节（在主题页勾选）': 'sections (tick inside topics)',
    '可练题量': 'Practice pool', '自测题 + 历年真题': 'drills + past paper items',
    '累计正确率': 'Overall accuracy', '尚未开始作答': 'No attempts yet',
    '考前捷径': 'Fast track', '题型通关': 'Question Types', '立即通关 →': 'Start now →',
    '今天做什么': "Today's focus", '待过小节': 'Up next',
    '全部小节已勾选掌握，现在把时间留给题型通关、历年卷和错题。':
      'All sections are ticked off — put your remaining time into Question Types, past papers, and mistakes.',
    '今日刷题': 'Daily drill',
    '保持手感：每天至少刷 10 道判断/单选巩固框架辨析，再挑 1 份历年卷手写论述与案例骨架。':
      'Stay sharp: run at least 10 T/F & MCQ drills daily to lock in frameworks, then outline essay and case answers from a past paper.',
    '暂未加载主题内容': 'No topics loaded', '请检查数据文件后刷新页面。': 'Check the data bundle and refresh the page.',
    '历年期末真题': 'Past Final Papers',
    // 知识点与主题页
    '知识点总览': 'Topics',
    '怎么看最省时间：先扫完「要点 + 核心框架」勾选掌握，再用闪卡默背关键概念与分类，最后刷 10 道辨析题并对照历年卷手写答案骨架。':
      'Fastest workflow: skim key points and frameworks, tick off mastered sections, drill definitions with flashcards, then run 10 concept questions and outline past paper answers.',
    '未找到该主题': 'Topic not found', '返回知识点': 'Back to topics',
    '本主题目录': 'On this page', '术语表': 'Glossary', '易错点': 'Watch out', '方法选择表': 'Method picker',
    '主题易错点': 'Topic pitfalls', '核心框架': 'Frameworks', '案例精讲': 'Case examples', '例题': 'Case examples', '解题步骤': 'Steps',
    'English': 'English', '中文': 'Chinese', '说明': 'Definition', '讲次': 'Paper',
    '看到题干出现这些关键词，直接套对应方法：': 'Match these cues in the question directly to the framework or method:',
    '题目情境 / 关键词': 'Cue / scenario', '用什么': 'Framework / method',
    '这一章过完了？趁热检验一下': 'Done with this topic? Lock it in now',
    '立刻做 10 道本主题自测题，做错的会自动收进错题本，考前集中扫雷。':
      'Run a 10-question check on this topic — any misses go straight to your mistake log for last-day cleanup.',
    // 框架页
    '核心框架速查': 'Framework Sheet',
    '集中收录 8 大主题全部高频理论框架与评分模型（NPD 阶段、团队结构、Sternberg 五成分、SIT 五模式、Rogers 扩散属性等）。支持关键词筛选与打印背诵。':
      'All high-frequency frameworks and scoring models across the 8 topics (NPD stages, team structures, Sternberg components, SIT templates, Rogers attributes, and more). Filter by keyword or print to revise.',
    '搜框架名、模型或关键词（如 SIT、NPD、Sternberg、Scoring）…': 'Filter by framework, model, or keyword (e.g. SIT, NPD, Sternberg, Scoring)…',
    '没有找到相关框架': 'No matching frameworks',
    '换个关键词（比如输入框架名或英文缩写），或点「全部」重置筛选。': 'Try another keyword (like a framework name or abbreviation), or click "All" to reset.',
    // 闪卡页
    '闪卡速背': 'Flashcards',
    '正面 · 点击或按空格翻面': 'Prompt · click or press Space',
    '背面 · 参考答案': 'Answer',
    '空格 / Y 翻面 · 1 不会 · 2 模糊 · 3 会 · ← → 切卡': 'Space / Y flip · 1 No · 2 Unsure · 3 Yes · ← → navigate',
    '当前筛选下没有闪卡': 'No flashcards in this filter',
    '点「全部主题」或切换别的主题继续刷卡。': 'Select "All topics" or pick another topic to keep going.',
    '✗ 不会': '✗ No', '~ 模糊': '~ Unsure', '✓ 会': '✓ Yes', '跳过 →': 'Skip →',
    // 题型通关
    '继续通关': 'Continue', '从第 1 型开始': 'Start with Type 1',
    'Section 1 · 论述题': 'Section 1 · Essays',
    'Section 2 · 案例分析': 'Section 2 · Case Studies',
    'Section 1 · 论述': 'Section 1 · Essay',
    'Section 2 · 案例': 'Section 2 · Case',
    '每型约 5–8 分钟': '~5–8 min per type',
    '题型清单暂未加载': 'No question types loaded',
    '请确认已生成题型数据后刷新页面。': 'Make sure the question-type data is built, then refresh.',
    '按考试顺序逐型突破': 'Walkthrough order',
    '✓ 已通关': '✓ Cleared',
    '← 全部题型': '← All types', '← 上一型': '← Prev type', '下一型 →': 'Next type →',
    '一眼识别：': 'How to spot it:',
    '变式题步骤': 'Worked steps',
    '✓ 答对了，这型稳了': "✓ Spot on — you've got this type.",
    '✗ 选错了，正确答案是 ': '✗ Not quite — correct answer: ',
    '答案': 'Answer', '输入数字': 'Enter value',
    '请先把所有空填完再交卷': 'Fill in every blank before checking.',
    '✓ 算对了（在容差范围内）': '✓ Correct (within tolerance).',
    '✗ 没对上，参考值：': '✗ Off target — expected: ',
    '提交判分': 'Check answer',
    '轮到你做': 'Your turn',
    '同型变式 · 单选': 'Twin MCQ · new scenario',
    '同型变式 · 换数手算': 'Twin drill · fresh numbers',
    '直接看步骤': 'Show steps',
    '全部题型都过完了': 'All question types cleared',
    '回列表复查薄弱题型，或去历年卷限时演练。': 'Review weaker types from the list, or sit a timed past paper.',
    '重标未过': 'Mark not cleared', '通关并进下一型 →': 'Clear & next →', '返回题型列表': 'Back to list',
    // 刷题 / 试卷 / 错题本
    '专项刷题': 'Practice Drills',
    '主题': 'Topic', '题型': 'Type', '难度': 'Level', '题数': 'Count',
    '混合': 'Mixed', '判断题': 'True/False', '不限': 'Any', '基础': 'Basic', '中等': 'Medium', '考试难度': 'Exam level',
    '当前为「专刷错题」模式，将只从错题本抽题，做对后可在错题本手动移除。':
      'Mistakes-only mode: drawing strictly from your mistake log. Remove items there once you solve them cleanly.',
    '本组结果': 'Set results', '正确率': 'Accuracy', '对 / 总': 'Correct / total', '错题': 'Missed questions',
    '掌握很稳。直接切「考试难度」加压，或挑一份历年期末卷限时 2 小时练习论述与案例写作。':
      'Solid mastery. Step up to Exam level or sit a timed 2-hour past paper to practise essay and case writing.',
    '基础已经站稳，但还有丢分点。点开下面错题，把容易混淆的框架维度、分类边界和案例判据再过一遍。':
      'Good footing, with a few leaks. Review the misses below — check framework dimensions, category boundaries, and case criteria.',
    '这组漏洞偏多，先别硬刷。回对应主题把核心框架与案例精讲再过一遍，或去「题型通关」按步骤找思路。':
      "Too many misses to push through blindly. Revisit the topic's frameworks and case examples, or walk through Question Types first.",
    '这个筛选组合下暂时没有题': 'No questions match these filters',
    '放宽主题、题型或难度筛选再试一次。': 'Broaden the topic, type, or difficulty filter and try again.',
    '没有找到这道题': 'Question not found',
    '历年期末试卷': 'Past Final Papers',
    '暂未加载试卷数据': 'No past papers loaded', '数据打包完成后会显示在这里。': 'They will appear here once the data bundle is built.',
    '含官方解答': 'Official solutions', '逐题精解': 'Worked solutions', '打开 →': 'Open →',
    '考前实战建议：挑最近两份试卷（2024-25 S2、2025-26 S2），限时 2 小时独立写出全部 6 题的框架要点、案例依据与评分推荐，再逐题对照答案骨架；薄弱题型直接回「题型通关」补漏。':
      'Exam drill tip: sit the two most recent papers (2024-25 S2, 2025-26 S2) under a 2-hour timer, writing out framework outlines, case evidence, and scoring recommendations for all 6 questions before checking the worked skeletons.',
    '未找到该份试卷': 'Paper not found', '返回试卷列表': 'Back to papers',
    '原始题面 PDF': 'Question PDF', '官方解答 PDF': 'Solution PDF',
    '专刷错题': 'Drill all mistakes',
    '确认清空全部错题记录？清空后无法恢复。': 'Clear your entire mistake log? This cannot be undone.',
    '错题本还是空的': 'Your mistake log is empty',
    '先去刷一组题，做错的题目会自动收进来方便考前扫雷。': 'Run a practice set first — any missed items land here automatically for pre-exam review.',
    '去刷第一组题': 'Start your first set',
    // 工具页
    '辅助工具': 'Utility Tools',
    '通用数值与统计辅助工具：适合做概念评分模型复算、市场调研数据核对与量化练习。CLA9003 期末核心仍在框架论述与案例分析，涉及评分表加权与汇总时务必写清得分步骤。':
      'General numerical and statistical utilities for checking scoring tables, survey data, and quantitative exercises. CLA9003 finals focus on essays and case analysis — always show weighted-score arithmetic clearly.',
    '说明：此处按高精度算法实时计算，核对评分表或数据练习时仍请写明计算过程。':
      'Note: computed live at full precision; always write down your scoring or calculation steps on the exam.',
    '描述统计': 'Descriptive stats', '概率分布': 'Distributions', '计数与排列': 'Counting',
    '区间估计': 'Confidence intervals', '假设检验': 'Hypothesis tests', '线性回归': 'Linear regression', '临界值': 'Critical values',
    '粘贴一列数据 → 均值/中位数/标准差/四分位': 'Paste a list of numbers → mean / median / SD / quartiles',
    '正态 / 二项 / 泊松 / 超几何 / 指数 / 均匀': 'Normal / binomial / Poisson / hypergeometric / exponential / uniform',
    'nCr、nPr、阶乘': 'nCr, nPr, factorials', '均值/比例的置信区间与样本量': 'CIs and sample sizes for means and proportions',
    'z/t 检验、比例检验、p 值': 'z/t tests, proportion tests, p-values', '最小二乘、R²、预测区间': 'Least squares, R², prediction intervals',
    'z、t、χ²、F 查表值': 'z, t, χ², F critical values',
    '数据': 'Data', '分母：': 'Denominator:', '样本（n−1）': 'Sample (n−1)', '总体（n）': 'Population (n)',
    '至少输入 2 个数。': 'Enter at least 2 numbers.', '分布': 'Distribution',
    '均值 μ': 'Mean μ', '标准差 σ': 'SD σ', '区间下限 a（可空）': 'Lower bound a (optional)', '区间上限 b（可空）': 'Upper bound b (optional)',
    '试验次数 n': 'Trials n', '成功概率 p': 'Success prob p', 'λ（均值）': 'λ (mean)',
    '总体 N': 'Population N', '总体中成功数 K': 'Successes K', '抽取 n': 'Draw n', '率 λ（=1/均值）': 'Rate λ (=1/mean)',
    '下限 a': 'Lower a', '上限 b': 'Upper b', '均值 CI': 'Mean CI', '比例 CI': 'Proportion CI',
    '样本量（均值）': 'Sample size (mean)', '样本量（比例）': 'Sample size (prop)',
    '样本均值 x̄': 'Sample mean x̄', '样本标准差 s': 'Sample SD s', '样本量 n': 'Sample size n', '置信水平（0.95）': 'Confidence (0.95)',
    'σ 已知（用 z）': 'σ known (z)', '样本比例 p̂（0.35）': 'Sample prop p̂ (0.35)', '总体标准差 σ': 'Population SD σ',
    '允许误差 E': 'Margin E', '估计比例 p（保守用 0.5）': 'Est. p (0.5 conservative)', '允许误差 E（0.03）': 'Margin E (0.03)',
    '备择假设': 'Alternative', '显著性水平 α': 'Significance α', 'H₀ 的 μ₀': 'Null μ₀', 'σ 已知（z 检验）': 'σ known (z test)',
    '样本比例 p̂（0.42）': 'Sample prop p̂ (0.42)', 'H₀ 的 p₀（0.35）': 'Null p₀ (0.35)',
    '双侧 H₁: ≠': 'Two-sided H₁: ≠', '右尾 H₁: >': 'Right-tailed H₁: >', '左尾 H₁: <': 'Left-tailed H₁: <',
    'x 数据（逗号或空格分隔）': 'x values (comma or space separated)', 'y 数据（数量与 x 相同）': 'y values (same length as x)',
    '预测点 x₀': 'Predict at x₀', 'x 与 y 数量要相同且至少 3 对。': 'x and y need the same length (at least 3 pairs).',
    '上侧概率 p（0.05）': 'Upper-tail p (0.05)', '自由度 df': 'df', '分子 df₁': 'Numerator df₁', '分母 df₂': 'Denominator df₂',
    '尾数 1 或 2': 'Tails (1 or 2)', 'α（0.05）': 'α (0.05)', '临界值 z': 'Critical z', '临界值 t': 'Critical t',
    'χ² 临界值': 'Critical χ²', 'F 临界值': 'Critical F', '标准误': 'Standard error', '标准误 SE': 'SE', '误差限 ME': 'Margin of error',
    '下限': 'Lower', '上限': 'Upper', '自由度': 'df', '临界值': 'Critical value', 'p 值': 'p-value', '结论': 'Conclusion',
    '拒绝 H₀': 'Reject H₀', '不拒绝 H₀': 'Do not reject H₀',
    '总和 Σx': 'Sum Σx', '中位数': 'Median', '众数': 'Mode', '极差': 'Range',
    '样本方差 s²': 'Sample var s²', '总体方差 σ²': 'Pop var σ²', '总体标准差 σ': 'Pop SD σ',
    '变异系数 CV': 'CV', 'IQR = Q3 − Q1': 'IQR = Q3 − Q1', '最小值 / 最大值': 'Min / max',
    // 进度页
    '复习进度': 'Progress',
    '所有勾选、作答与错题记录都只保存在当前浏览器（localStorage）。换设备或清理缓存前，记得在底部导出备份。':
      "All ticked sections, drill scores, and mistakes stay strictly in this browser's localStorage. Export a backup below before switching devices or clearing site data.",
    '知识点掌握': 'Sections mastered', '累计做题': 'Total attempts', '连续学习': 'Study streak',
    '标记「会」/ 已过': 'Known / reviewed', '去看看 →': 'Open →',
    '分主题': 'By topic', '掌握': 'Mastered', '做题': 'Attempts', '练 10 题': 'Drill 10',
    '最近做题': 'Recent activity',
    '已导入进度': 'Progress imported', '导入失败：不是有效的进度文件': 'Import failed: invalid backup JSON', '已清空': 'Data cleared',
    '确认清空全部学习记录（掌握进度、作答、错题、闪卡）？已导出的备份不受影响。':
      'Reset all study data (mastered sections, scores, mistakes, flashcards)? Exported backup files are unaffected.',
    '导出的 JSON 文件可以传到另一台设备，点「导入进度」原样恢复。':
      'Copy the exported JSON to another device and click "Import" to restore your progress.',
    // 计划页
    '考前计划': 'Study Plan',
    '把你还没掌握的小节均摊到考前每一天；在主题页勾选「已掌握」后，清单会自动缩减并重算节奏。':
      'Spreads your remaining sections across the days left until the exam. Tick sections off inside each topic to auto-update the daily pace.',
    '考试时间': 'Exam date & time',
    '默认日期为占位（2 小时闭卷），请改成你本学期的真实考试时间':
      'Placeholder date (2-hour closed-book final) — update this to your actual exam slot.',
    '已更新考试时间': 'Exam date updated',
    '距考试': 'Days left', '剩余知识点': 'Sections left', '建议每天': 'Daily target', '全部节数': 'Total sections',
    '接下来 7 天': 'Next 7 days', '待掌握清单': 'Remaining sections',
    '全部小节已勾选掌握，去刷历年卷和错题吧。': 'All sections are mastered — focus on past papers and mistakes now.',
    '机动 / 补漏': 'Buffer / catch-up', '（没有剩余节，刷题即可）': '(No sections left — run drills)',
    '今天': 'Today', '明天': 'Tomorrow',
    '考前 3 天冲刺建议：': 'Final 3-day sprint playbook:',
    '先用 1 天走完「题型通关」16 个高频题型（11 个论述 + 5 个案例），确保每类大题都知道起手框架、案例证据怎么提、结论怎么收。':
      'Spend Day 1 clearing all 16 Question Types (11 essay + 5 case) so you know the opening framework, evidence cues, and closing recommendation for every question type.',
    '每天限时 2 小时整卷演练 1 份近期期末真题（如 2024-25 S2、2025-26 S2），独立写完 3 道论述提纲 + 2 个案例分析与评分表，当场对照高分骨架查漏。':
      'Sit one recent past paper per day under a strict 2-hour timer (e.g. 2024-25 S2, 2025-26 S2), outlining all 3 essays and 2 cases including scoring tables, then check against the model skeletons.',
    '考前最后一晚不再开新内容：集中清零「错题本」、默背高频框架（NPD 团队结构、新产品六类、Sternberg 五成分、SIT 五模式、通用设计七原则、评分模型），睡前速过一遍闪卡。':
      'Skip new material on the final night: clear your Mistake Log, recite core frameworks (NPD team structures, six new-product types, Sternberg components, five SIT templates, universal design principles, scoring models), and run a quick flashcard sweep.',
    // 关于页
    '课程': 'Course', '中文名': 'Chinese title', '开课院校': 'Institution', '考试形式': 'Exam format',
    '2 小时 · 100 分 · 3 道论述 + 2 个案例（6 题全必答）':
      '2 hours · 100 marks · 3 essays + 2 cases (all 6 compulsory)',
    '期末为 2 小时闭卷考试，6 题全必答（近年卷为 Section 1 三道论述题 50 分 + Section 2 两个案例分析 50 分）。论述题重在完整列出框架、解释维度并给贴切例子；案例题重在紧扣题干事实（SIT 改动组件、Form/Technology/Benefit、评分表计算与取舍）给出明确建议。':
      'The final is a 2-hour closed-book exam with all 6 questions compulsory (recent papers: Section 1 three essays for 50 marks + Section 2 two case studies for 50 marks). Essays reward complete frameworks, clear dimensions, and fitting examples; cases reward linking evidence (SIT component changes, Form/Technology/Benefit, scoring tables and trade-offs) to an explicit recommendation.',
    '内容怎么来的': 'How the content is organized',
    '全站考点紧扣 2021-22 至 2025-26 的 7 份 CLA9003 期末真题整理，按 Section 1 论述题与 Section 2 案例分析拆成 16 个高频题型与 8 大核心主题。':
      'Built directly around 7 CLA9003 final papers (2021-22 through 2025-26), distilled into 16 recurring question types (11 essay + 5 case) and 8 core topics.',
    '历年卷题面以精简要点呈现，并保留原卷页码索引（L1–L7 对应 7 份试卷）；部分案例原文未附在试卷 PDF 内且无官方评分标准，SIT 案例判定与通用框架对照均已标明前提，请结合课堂讲义与案例材料核对。':
      'Past paper items are condensed to key prompts with original page references (L1–L7 for the 7 papers). Because some external case texts and official marking keys are not bundled in the exam PDFs, SIT template inferences and textbook frameworks clearly state their assumptions — cross-check against lecture slides and class readings.',
    '144 道原创自测题（48 道判断 + 96 道单选）与 200 张闪卡围绕真题考点重新设计新情境，方便反复巩固框架辨析与案例判断。':
      'The 144 original drills (48 T/F + 96 MCQ) and 200 flashcards test the exact same concepts in fresh scenarios so you can practise distinguishing frameworks and judging case evidence.',
    '右上角「EN+中 / EN / 中」可随时切换显示：默认英文为主、中文小字对照，方便熟悉英文考题表述的同时快速抓住思路。':
      'Use the top-right "EN+中 / EN / 中" toggle anytime: English with compact Chinese cues is on by default so you stay comfortable with exam phrasing while reading fast.',
    '版权说明：CLA9003 历年期末试卷及课程资料的版权归 Lingnan University 及相关授课教师所有。本站仅保留个人备考用的考点梳理、题型改写与独立练习，不包含亦不传播原始试卷 PDF。':
      'Copyright notice: past exam papers and course materials belong to Lingnan University and course instructors. This site contains only personal study notes, rewritten walkthroughs, and original practice items, and does not host or distribute original PDFs.',
    '核心主题': 'Topics', '知识小节': 'Sections', '原创自测题': 'Original drills', '速背闪卡': 'Flashcards', '真题小题': 'Past paper items',
    '中文对照词条': 'Chinese support entries', '更新时间': 'Last built',
    '全部内容静态打包，打开网页即可直接使用，无需联网请求后端。':
      'Everything is statically bundled — open the page and study offline with zero backend dependency.',
    '使用说明': 'How to use',
    '零依赖运行：打开网页即可离线使用，刷题、查框架、看真题与辅助工具均在浏览器本地执行。':
      'Offline-ready: drills, framework search, past papers, and tools all run locally in your browser.',
    '本地存储：掌握进度、作答记录、错题本与自定义考期保存在浏览器 localStorage（键名 cla9003-review-v1），换设备请前往「进度」页导出或导入。':
      'Local storage: mastery ticks, drill history, mistake log, and your custom exam date live in localStorage (key cla9003-review-v1). Transfer across devices via Progress → Export / Import.',
    '语言与主题：右上角可切换「EN+中 / EN / 中」三种对照模式以及浅色／深色主题，适配不同复习环境。':
      'Display modes: switch between EN+中, EN, and 中 or toggle light/dark mode from the top bar.',
    '常用快捷键：按 / 或 Ctrl+K 随时站内搜索；闪卡页按空格翻面、1/2/3 标记熟练度、左右方向键切卡；Esc 关闭弹窗。':
      'Shortcuts: / or Ctrl+K to search; on flashcards, Space flips, 1/2/3 rate confidence, ←/→ switch cards; Esc closes dialogs.',
  };

  /** 动态文案：数字/变量拼出来的句子 */
  const PATTERNS = [
    [/^按 7 份历年期末卷高频考点排好 (\d+) 类题（11 个论述题型 \+ 5 个案例题型）：.*$/, m => `${m[1]} recurring exam types from 7 past finals (11 essay + 5 case): study one worked past item, then test yourself on a fresh scenario — no textbook detour.`],
    [/^按 7 份历年期末卷拆成 (\d+) 个高频题型（(\d+) 个论述题型 \+ (\d+) 个案例题型）：.*$/, m => `${m[1]} recurring question types from 7 past finals (${m[2]} essay + ${m[3]} case): review one worked answer skeleton, then solve a fresh-scenario twin. Start here if you are short on time.`],
    [/^按 8 大核心主题编写的 (\d+) 道原创自测题：.*$/, m => `${m[1]} original drills across all 8 topics (T/F and 4-option MCQ) covering frameworks, team structures, SIT templates, and concept scoring. Misses auto-save to your mistake log.`],
    [/^(\d+) 份期末真题（2021-22 S1 至 2025-26 S2，共 (\d+) 题）逐小题拆解.*$/, m => `${m[1]} past final exams (2021-22 S1 to 2025-26 S2, ${m[2]} questions) broken down item by item with page numbers and marks. Outline your essay or case answer first, then check the skeleton and pitfalls.`],
    [/^按考试知识链条整理成 (\d+) 个主题、(\d+) 个小节与 (\d+) 道自测题：.*$/, m => `${m[1]} topics, ${m[2]} sections, and ${m[3]} drills ordered by exam flow — key takeaways, core frameworks, worked case examples, and common traps only.`],
    [/^合上笔记自己想答案，比反复通读管用得多。共 (\d+) 张卡，.*$/, m => `Recalling from memory beats passive re-reading. ${m[1]} cards shuffled each run — mark "No" to see a card again right away until it sticks.`],
    [/^刷题时做错的题会自动归档到这里（当前 (\d+) 道）。.*$/, m => `Every missed drill lands here automatically (${m[1]} currently). Re-work them before exam day and remove an item only once you solve it cleanly.`],
    [/^已通关 (\d+)\/(\d+)$/, m => `Cleared ${m[1]}/${m[2]}`],
    [/^已答 (\d+) 题$/, m => `${m[1]} attempted`],
    [/^今日目标 (\d+) 节$/, m => `Target: ${m[1]} today`],
    [/^其余 (\d+) 节排在「计划」页$/, m => `${m[1]} more scheduled in Plan`],
    [/^已练 (\d+) 题 · 对 (\d+)$/, m => `${m[1]} done · ${m[2]} right`],
    [/^(\d+) 大核心主题$/, m => `${m[1]} Core Topics`],
    [/^真题拆解 · (.+)$/, m => `Worked past question · ${m[1]}`],
    [/^([\d–-]+) 分$/, m => `${m[1]} marks`],
    [/^编号「(.+)」暂无对应内容，.*$/, m => `No content found for topic "${m[1]}". Go back and pick another topic.`],
    [/^题号 (.+) 不存在，.*$/, m => `Question ID ${m[1]} was not found. Start a fresh set from the question bank.`],
    [/^试卷编号 (.+) 不存在。$/, m => `Paper ID ${m[1]} was not found.`],
    [/^部分主题仍在整理中：(.+)。已上线主题均可直接使用。$/, m => `Still being compiled: ${m[1]}. All other topics are ready to use.`],
    [/^掌握 (\d+)\/(\d+) 节 · 正确率 (—|\d+%)$/, m => `${m[1]}/${m[2]} sections · accuracy ${m[3]}`],
    [/^掌握 (\d+)\/(\d+) 节$/, m => `${m[1]}/${m[2]} sections`],
    [/^(\d+) 框架 · (\d+) 题$/, m => `${m[1]} frameworks · ${m[2]} Qs`],
    [/^(\d+) 公式 · (\d+) 题$/, m => `${m[1]} frameworks · ${m[2]} Qs`],
    [/^正确率 (—|\d+%)$/, m => `Accuracy ${m[1]}`],
    [/^最近 (\d+) 天刷题记录，颜色越深题量越多$/, m => `Last ${m[1]} days — darker squares mean more drills completed`],
    [/^(\d+) 天$/, m => `${m[1]} days`],
    [/^(\d+) 节$/, m => `${m[1]} sections`],
    [/^(\d+) 个框架$/, m => `${m[1]} frameworks`],
    [/^(\d+) 个公式$/, m => `${m[1]} frameworks`],
    [/^(\d+) 小题$/, m => `${m[1]} items`],
    [/^已掌握 (\d+) 节，还剩 (\d+) 节；按当前考期每天需过 (\d+) 节。.*$/, m => `${m[1]} mastered, ${m[2]} left — ${m[3]} sections/day needed. Tight schedule: prioritize Question Types and sections with core frameworks and cases.`],
    [/^已掌握 (\d+) 节，还剩 (\d+) 节；每天推进 (\d+) 节即可。.*$/, m => `${m[1]} mastered, ${m[2]} left — ${m[3]} sections/day keeps you on track. Reserve the last 1–2 days for past papers and mistakes.`],
    [/^未来 7 天按每天 (\d+) 节可安排 (\d+) 节，其余 (\d+) 节顺延在后；.*$/, m => `The next 7 days fit ${m[2]} sections at ${m[1]}/day (${m[3]} follow after). Short on time? Prioritize high-mark Section 1 essay frameworks and Section 2 case types.`],
    [/^今天 · (.+)$/, m => `Today · ${m[1]}`],
    [/^明天 · (.+)$/, m => `Tomorrow · ${m[1]}`],
    [/^周([日一二三四五六]) · (.+)$/, m => `${({ 日: 'Sun', 一: 'Mon', 二: 'Tue', 三: 'Wed', 四: 'Thu', 五: 'Fri', 六: 'Sat' })[m[1]]} · ${m[2]}`],
    [/^本组对 (\d+)$/, m => `${m[1]} right`],
    [/^错 (\d+) 次$/, m => `missed ${m[1]}×`],
    [/^今日 (\d+) 题$/, m => `${m[1]} today`],
    [/^全部主题（(\d+) 题）$/, m => `All topics (${m[1]})`],
    [/^(.+)（(\d+)）$/, m => `${m[1]} (${m[2]})`],
    [/^全部 (\d+)$/, m => `All ${m[1]}`],
    [/^判断 (\d+)$/, m => `T/F ${m[1]}`],
    [/^单选 (\d+)$/, m => `MCQ ${m[1]}`],
    [/^论述 (\d+)$/, m => `Essay ${m[1]}`],
    [/^案例分析 (\d+)$/, m => `Case ${m[1]}`],
    [/^数值 (\d+)$/, m => `Num ${m[1]}`],
    [/^答案 (\d+)$/, m => `Answer ${m[1]}`],
    [/^题 p\.(\d+)$/, m => `Q p.${m[1]}`],
    [/^解 p\.(\d+)$/, m => `Sol. p.${m[1]}`],
    [/^ (\d+) 页$/, m => ` ${m[1]} pp.`],
  ];

  /** UI 文本：默认 both / zh 模式保留中文界面；en 模式切换为英文界面 */
  App.trText = function (s) {
    if (s == null || App.lang !== 'en') return s;
    const str = String(s);
    if (Object.prototype.hasOwnProperty.call(UI_EN, str)) return UI_EN[str];
    for (let i = 0; i < PATTERNS.length; i++) {
      const m = str.match(PATTERNS[i][0]);
      if (m) return PATTERNS[i][1](m, str);
    }
    return str;
  };

  /** 由外部补充词条 */
  App.addUI = function (dict) { Object.assign(UI_EN, dict); };

  App.applyLang();
})();
