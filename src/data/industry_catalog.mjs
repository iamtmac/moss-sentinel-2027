/**
 * 跨行业风控规则包、企业底线制度与实战毒单样本库
 * - 跨境外贸合规包（10 条中英双语核心规则）
 * - 重庆精密制造交付防漏损包（7 条制造红线规则）
 * - 共 17 条预置规则 × 7 份企业底线制度
 * - 2 份跨行业实战样本及让步核销回邮 + 去稻草人公有云基线对照实录
 */

export const ENTERPRISE_POLICIES = [
  {
    code: "WL-POL-01",
    industry: "trade",
    unit: "西部陆海新通道外贸风控部",
    title: "海外新客收款与信用证防软条款底线单",
    baseline:
      "首单严禁 0% 定金与无保 O/A 赊销，强制 30% T/T 备料定金 + 70% 即期不可撤销 L/C；信用证严禁夹带买方签字检验证书软条款。",
  },
  {
    code: "WL-POL-02",
    industry: "trade",
    unit: "家纺印染工艺与质控中心",
    title: "印染物理色差与免费打色样上限底线单",
    baseline:
      "每色免费打色样（Lab-Dip）封顶 2 轮；大货色差严格执行国际 AATCC 灰度 4 级（Delta E <= 1.0），以封存头缸确认样为唯一验收基准。",
  },
  {
    code: "WL-POL-03",
    industry: "trade",
    unit: "国际单证与海关合规科",
    title: "出口清关主体、发票如实申报与环保强检底线单",
    baseline:
      "无欧盟本土 EORI 严禁承接 DDP 清关包税，统一改报 FOB/CIF；商业发票与报关单 100% 金额一致，严禁低报拆汇；欧盟订单前置核验 REACH / PFAS-free / OEKO-TEX 证书。",
  },
  {
    code: "WL-POL-04",
    industry: "trade",
    unit: "集团法务与知识产权科",
    title: "花型外观专利权属与逾期违约金封顶底线单",
    baseline:
      "自有专利花型与 CAD 底库永归卖方，仅授权本单商业使用；逾期违约金封顶延迟货值的 5% 并豁免海运不可抗力。",
  },
  {
    code: "CQ-MFG-01",
    industry: "manufacturing",
    unit: "重庆精密压铸模具工程部",
    title: "模具试模改模次数封顶与书面 ECN 变更铁律",
    baseline:
      "合同内免费试模/修模封顶 2 次（T0/T1），超出客户设计变更一律签署书面 ECN 工程变更单按实计费；严禁凭微信群聊或口头指令擅自加急插单。",
  },
  {
    code: "CQ-MFG-02",
    industry: "manufacturing",
    unit: "重庆制造财务结算与供应链中心",
    title: "出厂三坐标终验锁款、铝锭联动与反无条件年降机制",
    baseline:
      "模具与首批次尾款以出厂三坐标（CMM）检验合格签收为节点，绝不绑定终端车企整车下线；铝锭波动超 ±5% 启动联动调价，严禁签无条件年度强制降价条款。",
  },
  {
    code: "CQ-MFG-03",
    industry: "manufacturing",
    unit: "重庆制造法务与质量体系办",
    title: "主机厂停线赔付封顶与 IATF 16949 归档规范",
    baseline:
      "交付延误违约金严格封顶当批次合同额 5%，不承担主机厂连带产线停线无限赔付；汽摩配套件出运前须完成 IATF 16949 / PPAP 三级质量文件归档。",
  },
];

export const BUILTIN_RULES = [
  // ================ 跨境外贸合规包（10 条中英双语核心规则） ================
  {
    id: "TR_OA_90",
    industry: "trade",
    category: "收款与账期敞口",
    severity: "CRITICAL",
    weight: 18,
    enabled: true,
    builtin: true,
    policyCode: "WL-POL-01",
    name: "远期赊销（O/A / Net 60+）高危放账",
    pattern:
      "\\b(O\\/A\\s*\\d*\\s*days?|open\\s+account|net\\s*(45|60|75|90|120)\\s*days?)\\b|(远期赊销|赊销\\s*\\d+\\s*天|账期\\s*(60|90|120)\\s*天|到港后\\s*(60|90)\\s*天付款)",
    keywordsDisplay: "O/A 90 days / open account / Net 60-120 / 远期赊销",
    why: "无信用保障的远期放账将货权与现金流风险 100% 转移给出口工厂，首单极易演变为恶意拖欠或坏账。",
    counter:
      "底线反制：首单拒绝无保 O/A 赊销，改为「30% T/T 预付定金 + 70% 不可撤销即期 L/C」；确需账期须先过中信保限额批复。",
  },
  {
    id: "TR_ZERO_DEPOSIT",
    industry: "trade",
    category: "收款与账期敞口",
    severity: "CRITICAL",
    weight: 16,
    enabled: true,
    builtin: true,
    policyCode: "WL-POL-01",
    name: "零预付款（0% Deposit）备料裸奔",
    pattern:
      "\\b(0%\\s*deposit|no\\s+(upfront\\s+)?deposit|zero\\s+deposit|without\\s+deposit)\\b|(零定金|无预付款|0%\\s*预付|不付定金)",
    keywordsDisplay: "0% deposit / no upfront deposit / 零定金",
    why: "定制家纺与染色面料一旦零定金锁坯布开染缸，买方中途弃单或压价将导致整批原材料与产能彻底沉没。",
    counter:
      "底线反制：坚持至少 30% T/T 备料定金实收后方可排产锁料，严禁零定金投产。",
  },
  {
    id: "TR_DDP_TAX",
    industry: "trade",
    category: "贸易术语与清关",
    severity: "HIGH",
    weight: 14,
    enabled: true,
    builtin: true,
    policyCode: "WL-POL-03",
    name: "DDP 目的国包税清关连带责任",
    pattern: "\\bDDP\\b|(完税后交货|双清包税|目的国包税清关)",
    keywordsDisplay: "DDP / 完税后交货 / 双清包税",
    why: "本厂在欧盟无本土 EORI 与 VAT 税号，承接 DDP 一旦遇目的港查验补税与滞箱费，清关延误罚单全由工厂兜底。",
    counter:
      "底线反制：改报 CIF 目的港或 FOB 启运港，由买方使用自身本土 EORI 资质清关并合规抵扣进口 VAT。",
  },
  {
    id: "TR_UNLIMITED_LABDIP",
    industry: "trade",
    category: "纺织印染工艺范围",
    severity: "HIGH",
    weight: 10,
    enabled: true,
    builtin: true,
    policyCode: "WL-POL-02",
    name: "无限次免费打色样（Lab-Dip 范围蔓延）",
    pattern:
      "(unlimited\\s+free\\s+(lab-?dips?|strike-?offs?))|(无限次?免费打色样|不限次免费打样|免费无限打样)",
    keywordsDisplay: "unlimited free lab-dips / strike-offs / 无限免费打色样",
    why: "多色号打色样耗材与染缸试机成本极高，突破本厂每色 2 轮免费上限会持续吞噬毛利并挤占技术部产能。",
    counter:
      "底线反制：明确每色免费打样上限 2 轮（ABC 三样），超轮次或中途改潘通色号按透明打样费计价。",
  },
  {
    id: "TR_EXTREME_DELTA_E",
    industry: "trade",
    category: "纺织印染工艺范围",
    severity: "CRITICAL",
    weight: 14,
    enabled: true,
    builtin: true,
    policyCode: "WL-POL-02",
    name: "反物理严苛色差拒收（Delta E < 0.3 / 零缸差）",
    pattern:
      "(Delta\\s*E\\s*<\\s*0\\.[1-5]|zero\\s+color\\s+variation|no\\s+shade\\s+variation)|(色差\\s*Delta\\s*E\\s*<\\s*0\\.[1-5]|零缸差|绝不允许色差)",
    keywordsDisplay: "Delta E < 0.3 / zero color variation / 零缸差",
    why: "工业纺织大缸批染必然存在微幅缸差，本厂验收底线为 AATCC 4 级（Delta E <= 1.0）。签下 Delta E < 0.3 等于赋予买方无条件拒收权。",
    counter:
      "底线反制：修正为国际通用 AATCC 灰度 4 级标准（Delta E <= 1.0），大货前双签封存头缸确认样。",
  },
  {
    id: "TR_UNCAPPED_PENALTY",
    industry: "trade",
    category: "违约与赔付封顶",
    severity: "HIGH",
    weight: 12,
    enabled: true,
    builtin: true,
    policyCode: "WL-POL-04",
    name: "无上限逾期违约金（Uncapped Penalty）",
    pattern:
      "(penalty\\s+shall\\s+be\\s+\\d+(?:\\.\\d+)?%\\s+per\\s+day|with\\s+no\\s+cap|uncapped\\s+(?:liquidated\\s+)?damages?)|(每日.{0,6}\\d+%?.{0,6}违约金|无上限违约金|违约金不封顶)",
    keywordsDisplay: "2% per day with no cap / uncapped damages / 无上限违约金",
    why: "西部陆海新通道铁海联运或远洋航线偶发船期波动，日罚 2% 且无封顶可能直接罚没整单本金。",
    counter:
      "底线反制：逾期违约金封顶在延迟批次货值的 5%（每周不超过 0.5%），并豁免不可抗力与船公司甩柜延误。",
  },
  {
    id: "TR_REACH_PFAS",
    industry: "trade",
    category: "跨境环保合规",
    severity: "MEDIUM",
    weight: 8,
    enabled: true,
    builtin: true,
    policyCode: "WL-POL-03",
    name: "欧盟 REACH / PFAS 无氟环保强检前置提示",
    pattern:
      "\\b(REACH|PFAS-?free|OEKO-?TEX|AZO-?free)\\b|(欧盟\\s*REACH|无氟防水|环保检测认证)",
    keywordsDisplay: "REACH / PFAS-free / OEKO-TEX / 无氟防水",
    why: "欧盟对纺织助剂 PFHxA/PFAS 限制严格，未提前备妥第三方合规报告将在目的港面临海关扣柜销毁。",
    counter:
      "前置核验：报价单附我方现有 C0 无氟助剂与 OEKO-TEX 证书；若需买方指定实验室出单批检测，明确测试费与 7 天前置周期。",
  },
  {
    id: "TR_LC_SOFT_CLAUSE",
    industry: "trade",
    category: "收款与账期敞口",
    severity: "CRITICAL",
    weight: 20,
    enabled: true,
    builtin: true,
    policyCode: "WL-POL-01",
    name: "信用证买方签字软条款（L/C Soft Clause）",
    pattern:
      "(soft\\s+clause|buyer'?s?\\s+signed\\s+inspection|applicant'?s?\\s+inspection\\s+certificate)|(软条款|买方签发.{0,8}检验证书|客户签字方可议付)",
    keywordsDisplay: "soft clause / buyer's signed inspection / 买方签字议付",
    why: "信用证夹带买方签字检验证书后，银行信用退化为买方单方意志，货到港后买方可恶意拒签卡死议付。",
    counter:
      "底线反制：删除买方签字条款，检验证书改由 SGS / BV / Intertek 等独立第三方出运前签发。",
  },
  {
    id: "TR_UNDERVALUE_INVOICE",
    industry: "trade",
    category: "贸易术语与清关",
    severity: "CRITICAL",
    weight: 22,
    enabled: true,
    builtin: true,
    policyCode: "WL-POL-03",
    name: "低报发票避税与第三方拆分收汇",
    pattern:
      "(undervalue\\s+invoice|declare\\s+only\\s+\\d+%|split\\s+the\\s+balance\\s+via\\s+third-?party)|(低报发票|做低发票金额|阴阳发票|第三方拆分收汇)",
    keywordsDisplay: "undervalue invoice / split via third-party / 低报发票",
    why: "低报金额触碰海关走私红线，并直接导致出口退税无法核销、外汇收款差额遭银行风控冻结。",
    counter:
      "底线反制：明确拒绝低报发票与第三方拆汇，坚持商业发票、报关单与收汇路径 100% 一致。",
  },
  {
    id: "TR_PREMATURE_IP",
    industry: "trade",
    category: "违约与赔付封顶",
    severity: "CRITICAL",
    weight: 18,
    enabled: true,
    builtin: true,
    policyCode: "WL-POL-04",
    name: "下单即单方掠夺花型/设计知识产权",
    pattern:
      "(IP\\s+(?:automatically\\s+)?belong(?:s)?\\s+exclusively\\s+to\\s+Buyer|drawings?\\s+and\\s+patterns?\\s+belong\\s+to\\s+Buyer)|(下单即.{0,10}知识产权归买方|花型专利归买方所有)",
    keywordsDisplay: "IP belong exclusively to Buyer / 花型知识产权归买方",
    why: "签发 PO 即让渡核心提花专利与设计底库，买方首单完成后即可携图纸转投低价代工厂。",
    counter:
      "底线反制：区分我方既有专利底库（永归卖方，仅授本单经销权）与买方专属新开发花型（结清全款后移交使用权）。",
  },

  // ================ 精密制造交付防漏损包（7 条重庆汽摩制造红线规则） ================
  {
    id: "MF_UNLIMITED_MOLD_MOD",
    industry: "manufacturing",
    category: "模具范围蔓延",
    severity: "CRITICAL",
    weight: 20,
    enabled: true,
    builtin: true,
    policyCode: "CQ-MFG-01",
    name: "无限次免费改模 / 修模（模具黑洞）",
    pattern:
      "(无限次?免费.{0,6}(?:改模|修模|试模)|免费修改模具直至|不限次数.{0,6}(?:改模|修模))|(unlimited\\s+free\\s+mold\\s+modifications?)",
    keywordsDisplay: "无限免费改模 / 不限次数修模 / unlimited free mold modifications",
    why: "高压压铸模具电火花加工与热处理返工成本极高，突破本厂 T0/T1 两次免费试模上限将击穿整套模具利润。",
    counter:
      "底线反制：合同明确 T0/T1 两次免费试模修模封顶，因甲方 3D 数模变更导致的额外改模须签书面 ECN 按工时计费。",
  },
  {
    id: "MF_OEM_FINAL_PAYMENT",
    industry: "manufacturing",
    category: "制造结算与账期",
    severity: "CRITICAL",
    weight: 20,
    enabled: true,
    builtin: true,
    policyCode: "CQ-MFG-02",
    name: "验货尾款绑定终端车企整车下线终验",
    pattern:
      "(尾款.{0,14}(?:终端车企|主机厂|整车厂).{0,10}(?:下线|终验|路试|验收)后(?:支付|结算|付款)|绑定终端车企验收)|(final\\s+payment\\s+upon\\s+OEM\\s+vehicle\\s+launch)",
    keywordsDisplay: "尾款绑定终端车企下线终验 / 主机厂验收后结算",
    why: "终端车企车型 SOP 往往延期 6–12 个月，将模具与首批次尾款挂钩在下游不可控节点，极易形成长期死账。",
    counter:
      "底线反制：尾款节点前置为「模具及首件经出厂三坐标（CMM）全尺寸检验合格并签收后 15 日内付清」，脱钩整车下线周期。",
  },
  {
    id: "MF_VERBAL_RUSH_ORDER",
    industry: "manufacturing",
    category: "排产与变更合规",
    severity: "HIGH",
    weight: 16,
    enabled: true,
    builtin: true,
    policyCode: "CQ-MFG-01",
    name: "无书面签字口头 / 群聊加急排产要求",
    pattern:
      "(无须书面签字|无需书面确认|口头通知或微信群指令.{0,12}(?:加急|插单|排产)|群聊通知即可直接投产|口头加急排产)",
    keywordsDisplay: "无须书面签字 / 口头或微信群指令加急排产",
    why: "跳过书面 ECN 直接切换 1600T 压铸机台，单次换模停机与夜班加急硬成本约 ¥4.8 万，事后极易扯皮自担。",
    counter:
      "底线反制：任何交期提前或插单须由双方授权代表签署书面《急单排产及费用确认单（ECN）》后方可换模投产。",
  },
  {
    id: "MF_RAW_MATERIAL_LOCK",
    industry: "manufacturing",
    category: "大宗原材料敞口",
    severity: "HIGH",
    weight: 18,
    enabled: true,
    builtin: true,
    policyCode: "CQ-MFG-02",
    name: "铝锭 / 特钢原材料涨价单边锁死不调价",
    pattern:
      "(原材料(?:价格)?(?:无论如何)?涨跌.{0,10}(?:锁死|均不调价|单方承担)|铝锭.{0,10}涨价.{0,8}不得调价|单边锁死单价)",
    keywordsDisplay: "原材料涨价单边锁死 / 铝锭涨价不得调价",
    why: "新能源压铸件中 ADC12 铝锭与 H13 模具钢占比超 55%，行情单边上行 10% 即可令加工费直接转负。",
    counter:
      "底线反制：锚定长江有色金属网 ADC12 铝锭基准日均价，行情波动超出 ±5% 时按当月均价自动联动调价。",
  },
  {
    id: "MF_UNCAPPED_LINE_STOP",
    industry: "manufacturing",
    category: "违约与停线赔付",
    severity: "CRITICAL",
    weight: 18,
    enabled: true,
    builtin: true,
    policyCode: "CQ-MFG-03",
    name: "违约金不设上限 / 连带承担主机厂产线停线全额索赔",
    pattern:
      "(违约金不设上限|不设赔付上限|承担(?:终端)?主机厂.{0,8}停线.{0,8}(?:全部|全额)损失|无上限停线索赔)",
    keywordsDisplay: "违约金不设上限 / 承担主机厂停线全额损失",
    why: "整车总装线停线每分钟索赔高达数万元，不封顶条款一次物流或供电波动即可令精密配套厂破产。",
    counter:
      "底线反制：逾期违约金封顶该延迟批次货值的 5%，明确排除间接停线损失，并建立 3 天安全周转库存缓冲。",
  },
  {
    id: "MF_IATF_PPAP_DOC",
    industry: "manufacturing",
    category: "汽摩质量体系核验",
    severity: "MEDIUM",
    weight: 8,
    enabled: true,
    builtin: true,
    policyCode: "CQ-MFG-03",
    name: "IATF 16949 / PPAP 三级质量文件归档前置核验",
    pattern:
      "\\b(IATF\\s*16949|PPAP\\s*Level\\s*3|PPAP\\s*三级)\\b|(IATF\\s*16949|PPAP\\s*三级文件)",
    keywordsDisplay: "IATF 16949 / PPAP 三级文件",
    why: "汽摩 Tier-1 配套出货前若漏交材质证明、PFMEA 与控制计划，会触发仓库拒收并延迟开票。",
    counter:
      "前置核验：随首批样件同步交付 IATF 16949 材质单、三坐标 CMM 报告及 PPAP 三级归档数据包。",
  },
  {
    id: "MF_ANNUAL_PRICE_CUT",
    industry: "manufacturing",
    category: "大宗原材料敞口",
    severity: "HIGH",
    weight: 16,
    enabled: true,
    builtin: true,
    policyCode: "CQ-MFG-02",
    name: "无条件强制年度降价（霸王年降条款）",
    pattern:
      "(无条件.{0,6}年降|强制年降|每年自动降价\\s*\\d+%|年降\\s*[3-9]%\\s*(?:且)?不得拒绝)|(mandatory\\s+annual\\s+price\\s+(?:cut|reduction))",
    keywordsDisplay: "无条件年降 5% / 强制年降 / mandatory annual price reduction",
    why: "汽摩供应链常在补充协议暗藏次年无条件强制年降 3%–8%，在未锁定年度采购量与原材料价格前提下将直接吞噬净利。",
    counter:
      "底线反制：拒绝无条件强制年降；年度调价须严格挂钩年度阶梯采购量达标及 ADC12 铝锭均价回落幅度。",
  },
];

export const DEFAULT_SAMPLES = [
  {
    id: "trade-eu-380k",
    industry: "trade",
    badge: "西部陆海新通道 · 欧洲家纺急单",
    title: "€380K 米兰家纺连锁 18 万米防水春亚纺/欧根纱急单",
    counterparty: "Bellini Casa S.r.l.（意大利米兰）",
    dealValue: "EUR 380,000",
    channel: "重庆团结村中欧班列 + 铁海联运出口",
    inquiryText: `Subject: Urgent PO Confirmation - 180,000m Waterproof Pongee & Organza (EUR 380,000)

Dear Chongqing & Yangtze Export Team,
Following our showroom alignment, Bellini Casa S.r.l. plans to place an urgent EUR 380,000 order via Western Land-Sea Corridor / Genoa port. Please sign and return these mandatory terms today:

1. Trade Term: DDP Milan warehouse (seller handles EU customs clearance and import VAT).
2. Payment Term: O/A 90 days after warehouse arrival with 0% deposit before production.
3. Color & Sampling: Factory shall provide unlimited free lab-dips across 18 shades, and guarantee strict Delta E < 0.3 across all bulk dye lots.
4. Compliance & Penalty: Goods must pass EU REACH and PFAS-free waterproof standards. Late shipment penalty shall be 2% per day with no cap.

Regards,
Matteo Conti | Head of Fabric Sourcing, Bellini Casa S.r.l.`,
    resolvedReplyText: `Subject: Re: Revised Commercial Terms Accepted - EUR 380,000 Order

Dear Export Team,
After reviewing your compliance dossier and enterprise baseline, Bellini Casa S.r.l. accepts your revised commercial terms:

1. Trade Term updated to CIF Genoa (Bellini Casa clears EU customs under our Italian EORI).
2. Payment Term updated to 30% T/T upfront deposit upon PI signing + 70% irrevocable L/C at sight.
3. Complimentary lab-dips capped at 2 rounds per shade; bulk color inspected per AATCC Grade 4 (Delta E <= 1.0) against signed shipping samples.
4. Late delivery liquidated damages capped at 5% max. Please attach existing OEKO-TEX / PFAS-free test certificate with the formal PI.

Best regards,
Matteo Conti | Bellini Casa S.r.l.`,
    baselineLlm: {
      modelLabel: "通用公有云大模型（直接贴原文对照）",
      latencySec: 9.6,
      tokensUsed: 1420,
      blindspotRuleIds: [
        "TR_DDP_TAX",
        "TR_UNLIMITED_LABDIP",
        "TR_EXTREME_DELTA_E",
        "TR_UNCAPPED_PENALTY",
      ],
      genericRuleIds: ["TR_OA_90", "TR_ZERO_DEPOSIT", "TR_REACH_PFAS"],
      rawOutput:
        "【通用大模型常规审查摘要】这笔 38 万欧元订单存在多处常规商业风险：1) O/A 90 天且 0% 定金对出口方资金占用较大，建议争取预付定金或信用证；2) 日罚 2% 无封顶的违约金比例偏高，建议谈判封顶；3) REACH 与 PFAS-free 需提前核对环保合规。关于 DDP 交货、18 个色号免费打色样以及 Delta E < 0.3，需结合贵司自身在欧盟是否具备清关资质、染厂工艺能力及客户战略价值综合评估后决定是否承接。",
      enterpriseBlindspots: [
        "不懂本厂私有红线与历史旧账：不知道我厂无欧盟 EORI 禁接 DDP、不知道本厂每色打样上限 2 轮与 AATCC 4 级（Delta E <= 1.0）大缸物理底线。",
        "无确定性字符坐标锚定与审批状态机：仅给泛泛文字建议，无法输出可复现的原文偏移高亮、精确扣分模型与双人审批回滚台账。",
        "核心商业机密被迫外传公有云：将 €380K 完整报价、客户主体与工艺底价直接发往公有云接口，触碰企业数据安全红线。",
      ],
      verdict:
        "实测基线 9.6s / 1,420 Tokens：虽能识别通用账期风险，但对本厂 EORI 资质、印染物理极限与制度编号盲区无解，且须将完整报价外传云端。",
    },
  },
  {
    id: "mfg-cq-260w",
    industry: "manufacturing",
    badge: "重庆精密汽摩制造 · 模具与排产协议",
    title: "¥260 万新能源电机壳体压铸模具与首批次急单协议",
    counterparty: "渝江智驱汽车部件有限公司（重庆两江新区 Tier-1）",
    dealValue: "CNY 2,600,000",
    channel: "重庆两江新区新能源汽摩配套急单",
    inquiryText: `《新能源电机壳体高压压铸模具及首批次急单补充协议》（合同额 ¥260 万元）

致：精密压铸制造中心，现就本次 4 套电机壳体模具开发及首批 8,000 件急单排产约定如下：

1. 改模条款：模具开发及试产阶段，乙方须配合甲方设计迭代提供无限次免费改模，直至终版数模冻结。
2. 结算节点：首付款 20%，其余 80% 尾款须在终端车企整车下线终验后支付。
3. 急单排产：鉴于车型抢装周期紧张，双方同意无须书面签字，凭口头通知或微信群指令加急排产即视为生效，乙方不得额外收取换模加班费。
4. 成本锁定：合同期内 ADC12 铝锭原材料价格无论如何涨跌均单边锁死单价，铝锭涨价不得调价。
5. 违约赔付：任一批次逾期交付，违约金不设上限，且乙方须全额承担终端主机厂产线停线全部损失。`,
    resolvedReplyText: `《新能源电机壳体模具及首批次急单补充协议（修订终版）》（合同额 ¥260 万元）

经双方工程、财务与法务代表核对确认，已修订全部高危条款：

1. 改模封顶：合同内包含 T0/T1 两次免费试模与修模；超出甲方 3D 数模变更走书面 ECN 工程变更单按实计费。
2. 结算节点：预付 40% 备料款，其余尾款在模具及首批样件经出厂三坐标（CMM）全尺寸检验合格签收后 15 日内付清。
3. 排产合规：任何急单插单或工艺变更须经双方书面签字确认 ECN 与加急工时费后执行。
4. 原材料联动：锚定长江有色 ADC12 铝锭基准均价，波动超 ±5% 启动联动调价。
5. 赔付封顶与质量归档：逾期违约金封顶当批次货值 5%（不含间接停线赔付）；随首批交付完整 IATF 16949 与 PPAP 三级文件。`,
    baselineLlm: {
      modelLabel: "通用公有云大模型（直接贴原文对照）",
      latencySec: 8.2,
      tokensUsed: 1180,
      blindspotRuleIds: [
        "MF_UNLIMITED_MOLD_MOD",
        "MF_VERBAL_RUSH_ORDER",
        "MF_RAW_MATERIAL_LOCK",
      ],
      genericRuleIds: ["MF_OEM_FINAL_PAYMENT", "MF_UNCAPPED_LINE_STOP"],
      rawOutput:
        "【通用大模型常规审查摘要】该 260 万元汽摩配套协议中，80% 尾款绑定终端车企终验回款周期较长，主机厂停线全额索赔敞口较大，建议与客户协商缩短结算周期并购买责任险。对于试产阶段配合多次改模、微信群快速响应加急及锁死材料单价，建议结合贵司产线稼动率、历史项目报价毛利以及前期会议约定自行权衡成本边界。",
      enterpriseBlindspots: [
        "不懂本厂私有红线与历史旧账：不知道重庆压铸车间 1600T 换模硬成本 ¥4.8 万、不知道 T0/T1 免费改模上限 2 次与三周前周工明确要求的 12% 压期加急费。",
        "无确定性字符坐标锚定与审批状态机：无法把条文直接钉到 CQ-MFG-01/02/03 制度编号，也无法强制触发 ECN 签批与双人风控门禁。",
        "核心报价与主机厂配套数据禁止外传公有云：将 ¥260 万模具底价、Tier-1 客户主体与压铸工艺发往外部公有云存在商业泄密隐患。",
      ],
      verdict:
        "实测基线 8.2s / 1,180 Tokens：能看出常规回款与停线压力，但对本厂换模成本、三周前评审会旧账与制度底线存在结构性盲区。",
    },
  },
];

export function createDefaultRules() {
  return BUILTIN_RULES.map((rule) => ({ ...rule }));
}

export function getPolicyByCode(code) {
  return ENTERPRISE_POLICIES.find((p) => p.code === code) || null;
}
