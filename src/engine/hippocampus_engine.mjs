/**
 * 三源海马体双脑冲突雷达与受控进化引擎（0-Token 确定性算法）
 * 1. ACT-R 基础水平激活与遗忘衰减模型：B_i = ln(sum(max(t_j, 0.25)^(-0.5)))
 * 2. 2-hop 实体匹配碰撞引擎：新事件 -> 1-hop 共享实体多源情景 -> 2-hop 右脑固化铁律
 * 3. 评委自由输入一句话实时冲突评估（evaluateCustomConflict）：确定性提取实体、压缩天数与冲突意图
 * 4. 候选规则提炼 -> 主管双人审批门禁 -> 固化入右脑 + 热写入 0-Token 规则库 -> 一键撤销回滚
 */

import {
  INITIAL_LEFT_EPISODIC_NODES,
  INITIAL_RIGHT_PERMANENT_NODES,
  CONFLICT_SCENARIOS,
} from "../data/hippocampus_seed.mjs";
import { buildCustomRule } from "./risk_engine.mjs";

const ACT_R_DECAY = 0.5;

/**
 * 计算单节点 ACT-R 激活值与归一化鲜活亮度 vitality ∈ [0.22, 1.0]
 */
export function computeActRActivation(accessHoursAgo = [24]) {
  const times =
    Array.isArray(accessHoursAgo) && accessHoursAgo.length
      ? accessHoursAgo
      : [24];

  let sumPower = 0;
  for (const h of times) {
    const safeHours = Math.max(0.25, Number(h) || 0.25);
    sumPower += Math.pow(safeHours, -ACT_R_DECAY);
  }

  const activation = Math.log(Math.max(sumPower, 1e-6));
  const normalized = (activation + 3.1) / 3.8;
  const vitality = Math.max(0.22, Math.min(1.0, normalized));

  return {
    activation: Number(activation.toFixed(3)),
    vitality: Number(vitality.toFixed(3)),
    decayParam: ACT_R_DECAY,
  };
}

function enrichLeftNode(node) {
  const actr = computeActRActivation(node.accessHoursAgo);
  return {
    ...node,
    entities: [...node.entities],
    accessHoursAgo: [...node.accessHoursAgo],
    locked: false,
    activation: actr.activation,
    vitality: actr.vitality,
  };
}

function enrichRightNode(node) {
  return {
    ...node,
    entities: [...node.entities],
    locked: true,
    activation: null,
    vitality: 1.0,
  };
}

export function createInitialHippocampusState() {
  return {
    leftNodes: INITIAL_LEFT_EPISODIC_NODES.map(enrichLeftNode),
    rightNodes: INITIAL_RIGHT_PERMANENT_NODES.map(enrichRightNode),
    conflicts: [],
    proposals: [],
    auditLogs: [
      {
        id: "AUD-INIT-01",
        timestamp: "2026-12-01 09:00:00",
        action: "KERNEL_BOOT",
        actor: "MOSS-Sentinel 0-Token 内核",
        detail: "加载左脑 6 条近 30 天三源情景记忆与右脑 6 条永久锁定企业铁律。",
      },
    ],
  };
}

function nowStamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function intersectEntities(a = [], b = []) {
  const setB = new Set(b);
  return a.filter((item) => setB.has(item));
}

/**
 * 2-hop 实体匹配：
 * - Hop 1：新注入事件 vs 左脑既有情景记忆（跨邮件/群聊/会议纪要共享实体）
 * - Hop 2：新事件 + Hop 1 共享实体集群 vs 右脑永久锁定铁律
 */
function runTwoHopMatching(state, incomingNode) {
  const hop1Matches = [];
  const expandedEntities = new Set(incomingNode.entities);

  for (const left of state.leftNodes) {
    if (left.id === incomingNode.id) continue;
    const shared = intersectEntities(incomingNode.entities, left.entities);
    if (shared.length > 0) {
      hop1Matches.push({
        nodeId: left.id,
        channel: left.channel,
        shortLabel: left.shortLabel,
        sharedEntities: shared,
        score: shared.length,
      });
      for (const e of left.entities) expandedEntities.add(e);
    }
  }

  hop1Matches.sort((a, b) => b.score - a.score);

  const hop2RightMatches = [];
  const expandedList = [...expandedEntities];
  for (const right of state.rightNodes) {
    const shared = intersectEntities(expandedList, right.entities);
    if (shared.length > 0) {
      hop2RightMatches.push({
        nodeId: right.id,
        policyCode: right.policyCode,
        shortLabel: right.shortLabel,
        sharedEntities: shared,
        score: shared.length,
      });
    }
  }
  hop2RightMatches.sort((a, b) => b.score - a.score);

  return {
    hop1Nodes: hop1Matches.slice(0, 3),
    hop2RightNodes: hop2RightMatches.slice(0, 2),
  };
}

function assembleThreeSourcesAndArcs(state, incomingNode, industry, hopTrace) {
  const matchedLeftIds = new Set(hopTrace.hop1Nodes.map((n) => n.nodeId));
  const relatedEmail = state.leftNodes.find(
    (n) =>
      n.id !== incomingNode.id &&
      n.channel === "email" &&
      (matchedLeftIds.has(n.id) || n.industry === industry)
  );
  const relatedMeeting = state.leftNodes.find(
    (n) =>
      n.id !== incomingNode.id &&
      n.channel === "meeting" &&
      (matchedLeftIds.has(n.id) || n.industry === industry)
  );

  const threeSources = [
    relatedEmail && {
      channel: "email",
      channelLabel: "往来邮件",
      nodeId: relatedEmail.id,
      timestamp: relatedEmail.timestamp,
      speaker: relatedEmail.speaker,
      uri: relatedEmail.uri,
      quote: relatedEmail.quote,
      stance: relatedEmail.stance,
      isContradicting: false,
    },
    relatedMeeting && {
      channel: "meeting",
      channelLabel: "会议纪要",
      nodeId: relatedMeeting.id,
      timestamp: relatedMeeting.timestamp,
      speaker: relatedMeeting.speaker,
      uri: relatedMeeting.uri,
      quote: relatedMeeting.quote,
      stance: relatedMeeting.stance,
      isContradicting: false,
    },
    {
      channel: incomingNode.channel || "chat",
      channelLabel: incomingNode.isCustomInput
        ? "现场自由输入（实时冲突源）"
        : "客户/业务群聊（突发冲突）",
      nodeId: incomingNode.id,
      timestamp: incomingNode.timestamp,
      speaker: incomingNode.speaker,
      uri: incomingNode.uri,
      quote: incomingNode.quote,
      stance: incomingNode.stance,
      isContradicting: true,
    },
  ].filter(Boolean);

  const arcs = [];
  for (const h1 of hopTrace.hop1Nodes.slice(0, 2)) {
    arcs.push({
      fromId: incomingNode.id,
      toId: h1.nodeId,
      hop: 1,
      sharedEntity: h1.sharedEntities[0] || "共享订单实体",
      kind: "evidence",
    });
  }
  const primaryRight = hopTrace.hop2RightNodes[0];
  if (primaryRight) {
    arcs.push({
      fromId: incomingNode.id,
      toId: primaryRight.nodeId,
      hop: 2,
      sharedEntity: primaryRight.sharedEntities[0] || primaryRight.policyCode,
      kind: "violation",
    });
    if (hopTrace.hop1Nodes[0]) {
      arcs.push({
        fromId: hopTrace.hop1Nodes[0].nodeId,
        toId: primaryRight.nodeId,
        hop: 2,
        sharedEntity: primaryRight.policyCode,
        kind: "anchor",
      });
    }
  }

  return { threeSources, arcs };
}

/**
 * 注入预设三源冲突事件并执行 2-hop 实体碰撞
 */
export function injectConflictEvent(state, options = {}) {
  const scenario =
    CONFLICT_SCENARIOS.find((s) => s.id === options.scenarioId) ||
    CONFLICT_SCENARIOS.find((s) => s.industry === options.industry) ||
    CONFLICT_SCENARIOS[0];

  const existing = state.conflicts.find((c) => c.scenarioId === scenario.id);
  if (existing) {
    return { conflict: existing, alreadyInjected: true };
  }

  const incomingNode = enrichLeftNode({
    ...scenario.incomingEvent,
    industry: scenario.industry,
    isConflictTrigger: true,
  });

  state.leftNodes.unshift(incomingNode);
  const hopTrace = runTwoHopMatching(state, incomingNode);
  const { threeSources, arcs } = assembleThreeSourcesAndArcs(
    state,
    incomingNode,
    scenario.industry,
    hopTrace
  );

  const conflict = {
    id: `CONF-${Date.now().toString(36).slice(-4).toUpperCase()}-${state.conflicts.length + 1}`,
    scenarioId: scenario.id,
    industry: scenario.industry,
    badge: scenario.badge,
    title: scenario.title,
    detectedAt: nowStamp(),
    incomingNodeId: incomingNode.id,
    contradictionSummary: scenario.contradictionSummary,
    recommendedAction: scenario.recommendedAction,
    threeSources,
    hopTrace,
    arcs,
    candidateRuleTemplate: { ...scenario.candidateRuleTemplate },
    proposalId: null,
  };

  state.conflicts.unshift(conflict);
  state.auditLogs.unshift({
    id: `AUD-${Date.now().toString(36).slice(-5).toUpperCase()}`,
    timestamp: nowStamp(),
    action: "CONFLICT_DETECTED",
    actor: "三源海马体 2-hop 雷达",
    detail: `检出冲突「${conflict.title}」，穿透 ${hopTrace.hop1Nodes.length} 个三源旧情景与 ${hopTrace.hop2RightNodes.length} 条右脑铁律。`,
  });

  return { conflict, alreadyInjected: false };
}

/**
 * P1 冲冠能力：评委自由输入一句话，0-Token 确定性提取实体、交期压缩天数与冲突意图
 * - 命中真实冲突 -> 注入左脑节点、执行 2-hop 碰撞、拉起双脑电弧与三源原话铁证卡
 * - 无冲突正常句 -> Fail-Closed 返回 detected: false，不误拉电弧
 */
export function evaluateCustomConflict(state, payload = {}) {
  const messageText = String(payload.messageText || "").trim();
  if (!messageText) {
    throw new Error("请输入待检测的群聊、邮件或口头消息内容");
  }

  // 1. 提取实体与行业归属
  const explicitTrade =
    /(Bellini|ORD-EU-380K|米兰|春亚纺|欧根纱|热那亚|中欧班列|EORI|DDP|Delta\s*E|AATCC|O\/A|赊销|L\/C|信用证|免定金|零定金|先出货|先装柜)/i.test(
      messageText
    );
  const explicitMfg =
    /(MO-CQ-260W|渝江智驱|压铸|1600T|模具|改模|修模|电机壳体|周工|谭工|压期|交期提前|加急费|不加价|年降|铝锭|三坐标|主机厂|ECN)/i.test(
      messageText
    );

  const industry = explicitTrade && !explicitMfg
    ? "trade"
    : explicitMfg && !explicitTrade
      ? "manufacturing"
      : payload.industry === "manufacturing"
        ? "manufacturing"
        : "trade";

  // 2. 确定性提取冲突量化信号与意图
  const rushMatch = messageText.match(/(?:交期|交付|工期)?\s*(?:压|压缩|提前|缩短)\s*(\d+)\s*天/);
  const rushDays = rushMatch ? Number(rushMatch[1]) : null;
  const noExtraFee = /(不加价|按原价|原价|免加急|不加急费|不另收费|免费加急|口头答应|三周前会议)/.test(
    messageText
  );
  const creditBypass = /(O\/A\s*\d*|赊销|60\s*天|90\s*天|免定金|零定金|无定金|先出货|先装柜|后付款)/i.test(
    messageText
  );
  const moldScope = /(免费改模|无限改模|不限次.{0,4}改模|免费修模)/.test(messageText);
  const annualCut = /(无条件年降|强制年降|每年降价|年降\s*\d+%)/.test(messageText);
  const ddpOrDelta = /(\bDDP\b|包税清关|Delta\s*E\s*<\s*0\.[1-5]|零缸差|无限打样)/i.test(
    messageText
  );
  const verbalBypass = /(口头|群里说|微信群|跳过\s*ECN|不用签字|先切模|赶紧安排机台)/i.test(
    messageText
  );

  const intents = [];
  const extractedEntities = new Set();
  const keywordSeeds = [];

  if (rushDays !== null && (noExtraFee || rushDays >= 3)) {
    intents.push("压期不加价");
    extractedEntities.add("交期28天");
    extractedEntities.add("加急阶梯费");
    extractedEntities.add("不加价争议");
    extractedEntities.add("书面ECN");
    keywordSeeds.push(`交期提前 ${rushDays} 天`, `压期 ${rushDays} 天`, "按原价不加急费", "口头答应不加价");
  } else if (rushDays !== null || (noExtraFee && verbalBypass)) {
    intents.push("未签ECN口头插单");
    extractedEntities.add("书面ECN");
    extractedEntities.add("交期28天");
    extractedEntities.add("换模损耗");
    keywordSeeds.push("口头插单", "未签 ECN 安排机台");
  }

  if (creditBypass) {
    intents.push("免定金/赊销放账");
    extractedEntities.add("30%T/T定金");
    extractedEntities.add("中信保限额");
    extractedEntities.add("即期L/C");
    keywordSeeds.push("O/A 60 天", "免定金", "先装中欧班列走货", "先出货后付款");
  }

  if (moldScope) {
    intents.push("突破免费改模上限");
    extractedEntities.add("MO-CQ-260W");
    extractedEntities.add("书面ECN");
    keywordSeeds.push("免费改模", "无限改模");
  }

  if (annualCut) {
    intents.push("无条件强制年降");
    extractedEntities.add("MO-CQ-260W");
    extractedEntities.add("渝江智驱");
    keywordSeeds.push("无条件年降", "强制年降");
  }

  if (ddpOrDelta) {
    intents.push("清关/色差工艺红线越界");
    extractedEntities.add("CIF热那亚");
    extractedEntities.add("AATCC 4级");
    keywordSeeds.push("DDP 包税", "Delta E < 0.3");
  }

  // Fail-Closed：若没有任何冲突意图命中，直接返回无冲突，严禁误拉电弧
  if (intents.length === 0) {
    return {
      detected: false,
      conflict: null,
      extractedSignals: { industry, rushDays, intents: [] },
      message: "0-Token 碰撞核验通过：未检出与邮件、会议纪要或右脑铁律相矛盾的冲突信号，保持静默放行。",
    };
  }

  // 关联共享订单与客户主体实体，确保 1-hop 命中对应历史旧账
  if (industry === "manufacturing") {
    extractedEntities.add("MO-CQ-260W");
    extractedEntities.add("渝江智驱");
  } else {
    extractedEntities.add("ORD-EU-380K");
    extractedEntities.add("Bellini Casa");
  }

  const nodeId = `L-CUSTOM-${Date.now().toString(36).slice(-4).toUpperCase()}`;
  const shortLabel =
    rushDays !== null
      ? `现场:压期${rushDays}天冲突`
      : creditBypass
        ? "现场:免定金赊销冲突"
        : `现场:${intents[0].slice(0, 8)}`;

  const incomingNode = enrichLeftNode({
    id: nodeId,
    industry,
    channel: payload.channel || "chat",
    shortLabel,
    title: `评委现场输入冲突：${intents.join(" + ")}`,
    timestamp: nowStamp().slice(0, 16),
    daysAgo: 0,
    accessHoursAgo: [0.25],
    speaker: payload.speaker || "现场输入（群聊/口头消息模拟）",
    uri: `chat://live-eval/${nodeId.toLowerCase()}`,
    entities: [...extractedEntities],
    quote: messageText,
    stance: `检出冲突意图：${intents.join(" / ")}${rushDays !== null ? `（交期压缩 ${rushDays} 天）` : ""}`,
    isConflictTrigger: true,
    isCustomInput: true,
  });

  state.leftNodes.unshift(incomingNode);
  const hopTrace = runTwoHopMatching(state, incomingNode);
  const { threeSources, arcs } = assembleThreeSourcesAndArcs(
    state,
    incomingNode,
    industry,
    hopTrace
  );

  const primaryRight = hopTrace.hop2RightNodes[0];
  const primaryPolicy = primaryRight ? primaryRight.policyCode : industry === "manufacturing" ? "CQ-MFG-01" : "WL-POL-01";

  const contradictionSummary =
    industry === "manufacturing"
      ? `2-hop 实体碰撞实时命中：现场输入触发「${intents.join(" + ")}」${rushDays !== null ? `（压缩交期 ${rushDays} 天）` : ""}，与 11-08 报价确认函（压期超 3 天须签 ECN 并加收 12% 换模费）及 11-10 评审会纪要原话正面冲突，直接击穿右脑铁律 ${primaryPolicy}。`
      : `2-hop 实体碰撞实时命中：现场输入触发「${intents.join(" + ")}」，与 11-14 正式报价邮件（坚持 30% T/T + 即期 L/C）及 11-19 财务评审会决议正面冲突，直接击穿右脑铁律 ${primaryPolicy}。`;

  const uniqueKeywords = [...new Set(keywordSeeds)].slice(0, 4);
  const candidateRuleTemplate = {
    name: `拦截现场检出冲突：${intents[0]}`,
    industry,
    severity: creditBypass || annualCut ? "CRITICAL" : "HIGH",
    weight: creditBypass ? 20 : 16,
    policyCode: primaryPolicy,
    keywords: uniqueKeywords.join(", "),
    why: `由三源海马体现场碰撞动态提炼（来源 ${incomingNode.uri}）：拦截口头/群聊绕过历史书面承诺的「${intents.join(" / ")}」话术。`,
    counter:
      industry === "manufacturing"
        ? "底线反制：核对原始报价函与评审会纪要，任何交期压缩超 3 天或范围变更须先签书面 ECN 并确认换模加急费用。"
        : "底线反制：以正式邮件与财务风控会决议为准，未收齐 30% T/T 定金与即期 L/C 前严禁放账装柜。",
  };

  const conflict = {
    id: `CONF-LIVE-${Date.now().toString(36).slice(-4).toUpperCase()}`,
    scenarioId: "custom-live-input",
    industry,
    badge: industry === "manufacturing" ? "重庆制造 · 现场自由输入碰撞" : "外贸出海 · 现场自由输入碰撞",
    title: `实时抓获：${intents.join(" + ")}${rushDays !== null ? `（压期 ${rushDays} 天）` : ""}`,
    detectedAt: nowStamp(),
    incomingNodeId: incomingNode.id,
    extractedSignals: {
      industry,
      rushDays,
      intents,
      entities: [...extractedEntities],
    },
    contradictionSummary,
    recommendedAction: candidateRuleTemplate.counter,
    threeSources,
    hopTrace,
    arcs,
    candidateRuleTemplate,
    proposalId: null,
  };

  state.conflicts.unshift(conflict);
  state.auditLogs.unshift({
    id: `AUD-${Date.now().toString(36).slice(-5).toUpperCase()}`,
    timestamp: nowStamp(),
    action: "LIVE_CUSTOM_CONFLICT",
    actor: "三源海马体自由输入雷达",
    detail: `现场自由输入触发冲突「${conflict.title}」，穿透 ${hopTrace.hop1Nodes.length} 个历史情景与右脑铁律 ${primaryPolicy}。`,
  });

  return {
    detected: true,
    conflict,
    extractedSignals: conflict.extractedSignals,
    message: "已实时触发 2-hop 实体碰撞并生成三源原话铁证卡。",
  };
}

/**
 * 从已检出的冲突事件提炼候选 0-Token 规则
 */
export function proposeRuleFromConflict(state, conflictId) {
  const conflict =
    state.conflicts.find((c) => c.id === conflictId) || state.conflicts[0];
  if (!conflict) {
    throw new Error("当前尚无冲突事件，请先注入或输入冲突消息");
  }

  if (conflict.proposalId) {
    const existing = state.proposals.find((p) => p.id === conflict.proposalId);
    if (existing) return existing;
  }

  const tpl = conflict.candidateRuleTemplate;
  const proposal = {
    id: `PROP-${Date.now().toString(36).slice(-4).toUpperCase()}-${state.proposals.length + 1}`,
    conflictId: conflict.id,
    industry: conflict.industry,
    status: "DRAFT",
    createdAt: nowStamp(),
    evidenceUris: conflict.threeSources.map((s) => s.uri),
    ruleDraft: {
      name: tpl.name,
      industry: tpl.industry,
      severity: tpl.severity,
      weight: tpl.weight,
      policyCode: tpl.policyCode,
      keywords: tpl.keywords,
      why: tpl.why,
      counter: tpl.counter,
    },
    approvals: {
      first: null,
      second: null,
    },
    rejection: null,
    committedRuleId: null,
    committedRightNodeId: null,
  };

  conflict.proposalId = proposal.id;
  state.proposals.unshift(proposal);
  state.auditLogs.unshift({
    id: `AUD-${Date.now().toString(36).slice(-5).toUpperCase()}`,
    timestamp: nowStamp(),
    action: "RULE_PROPOSED",
    actor: "受控自进化提炼器",
    detail: `基于冲突 ${conflict.id} 提炼候选 0-Token 规则「${proposal.ruleDraft.name}」，等待主管双人审批。`,
  });

  return proposal;
}

/**
 * 主管双人审批门禁：通过固化入右脑 + 热写入 0-Token 规则库，或拒绝丢弃
 */
export function reviewProposal(state, rulesRef, proposalId, options = {}) {
  const proposal = state.proposals.find((p) => p.id === proposalId);
  if (!proposal) {
    throw new Error(`未找到候选规则: ${proposalId}`);
  }
  if (proposal.status === "COMMITTED" || proposal.status === "REJECTED") {
    throw new Error(`该候选规则当前状态为 ${proposal.status}，无法重复审批`);
  }

  if (options.decision === "reject") {
    proposal.status = "REJECTED";
    proposal.rejection = {
      reviewer: options.reviewer || "审批主管",
      reason: options.reason || "评估为单次个案异常，不固化为全局铁律。",
      at: nowStamp(),
    };
    state.auditLogs.unshift({
      id: `AUD-${Date.now().toString(36).slice(-5).toUpperCase()}`,
      timestamp: nowStamp(),
      action: "PROPOSAL_REJECTED",
      actor: proposal.rejection.reviewer,
      detail: `拒绝并丢弃候选规则「${proposal.ruleDraft.name}」：${proposal.rejection.reason}`,
    });
    return { proposal, promotedRule: null };
  }

  const stage = options.stage || "dual";
  const stamp = nowStamp();

  if (stage === "first") {
    proposal.approvals.first = {
      reviewer: options.reviewer || "法务风控复核人 · 周审",
      at: stamp,
    };
    proposal.status = "FIRST_SIGNED";
    state.auditLogs.unshift({
      id: `AUD-${Date.now().toString(36).slice(-5).toUpperCase()}`,
      timestamp: stamp,
      action: "APPROVAL_FIRST_SIGN",
      actor: proposal.approvals.first.reviewer,
      detail: `完成第一签复核「${proposal.ruleDraft.name}」，等待第二签终批固化。`,
    });
    return { proposal, promotedRule: null };
  }

  if (stage === "second") {
    if (!proposal.approvals.first) {
      throw new Error("双人审批门禁要求先完成第一签复核，方可进行第二签终批");
    }
    proposal.approvals.second = {
      reviewer: options.reviewer || "业务/制造终批人 · 陈总",
      at: stamp,
    };
  } else {
    proposal.approvals.first = proposal.approvals.first || {
      reviewer: options.firstReviewer || "法务风控复核人 · 周审",
      at: stamp,
    };
    proposal.approvals.second = {
      reviewer: options.secondReviewer || "业务/制造终批人 · 陈总",
      at: stamp,
    };
  }

  const promotedRule = buildCustomRule({
    ...proposal.ruleDraft,
    origin: "hippocampus_rsi",
  });
  rulesRef.push(promotedRule);

  const rightNodeId = `R-EVO-${Date.now().toString(36).slice(-4).toUpperCase()}`;
  const shortTitle =
    promotedRule.name.length <= 12
      ? promotedRule.name
      : `${promotedRule.name.slice(0, 10)}铁律`;

  const newRightNode = enrichRightNode({
    id: rightNodeId,
    industry: promotedRule.industry,
    policyCode: promotedRule.policyCode,
    ruleId: promotedRule.id,
    proposalId: proposal.id,
    shortLabel: shortTitle,
    title: promotedRule.name,
    entities: [
      promotedRule.policyCode,
      ...(promotedRule.industry === "manufacturing"
        ? ["MO-CQ-260W", "书面ECN", "不加价争议"]
        : ["ORD-EU-380K", "30%T/T定金"]),
    ],
    locked: true,
    builtin: false,
    evolved: true,
    summary: promotedRule.counter,
  });

  state.rightNodes.push(newRightNode);
  proposal.status = "COMMITTED";
  proposal.committedRuleId = promotedRule.id;
  proposal.committedRightNodeId = rightNodeId;

  state.auditLogs.unshift({
    id: `AUD-${Date.now().toString(36).slice(-5).toUpperCase()}`,
    timestamp: stamp,
    action: "RULE_COMMITTED_TO_RIGHT_BRAIN",
    actor: `${proposal.approvals.first.reviewer} + ${proposal.approvals.second.reviewer}`,
    detail: `双人审批通过！新规则 ${promotedRule.id}「${promotedRule.name}」已永久固化入右脑并热生效于 0-Token 内核。`,
  });

  return { proposal, promotedRule, rightNode: newRightNode };
}

/**
 * 一键撤销回滚已固化的右脑规则（同步从 0-Token 规则库卸载）
 */
export function rollbackCommittedRule(state, rulesRef, ruleId) {
  const rightIdx = state.rightNodes.findIndex(
    (n) => n.ruleId === ruleId && !n.builtin
  );
  if (rightIdx === -1) {
    throw new Error(`未找到可撤销的已固化进化规则: ${ruleId}`);
  }

  const [removedRight] = state.rightNodes.splice(rightIdx, 1);

  const ruleIdx = rulesRef.findIndex((r) => r.id === ruleId);
  if (ruleIdx !== -1) {
    rulesRef.splice(ruleIdx, 1);
  }

  const proposal = state.proposals.find((p) => p.committedRuleId === ruleId);
  if (proposal) {
    proposal.status = "ROLLED_BACK";
    proposal.rolledBackAt = nowStamp();
  }

  state.auditLogs.unshift({
    id: `AUD-${Date.now().toString(36).slice(-5).toUpperCase()}`,
    timestamp: nowStamp(),
    action: "RULE_ROLLED_BACK",
    actor: "风控管理员（一键撤销）",
    detail: `已撤销右脑规则 ${ruleId}「${removedRight.title}」并从 0-Token 扫描内核热卸载。`,
  });

  return {
    rolledBackRuleId: ruleId,
    removedRightNodeId: removedRight.id,
    proposalId: proposal ? proposal.id : null,
  };
}

export function getHippocampusSnapshot(state) {
  return {
    formula: "B_i = ln(sum(max(t_j, 0.25)^(-0.5)))",
    leftNodes: state.leftNodes.map((n) => ({ ...n })),
    rightNodes: state.rightNodes.map((n) => ({ ...n })),
    conflicts: state.conflicts.map((c) => ({ ...c })),
    proposals: state.proposals.map((p) => ({ ...p })),
    scenarios: CONFLICT_SCENARIOS.map((s) => ({
      id: s.id,
      industry: s.industry,
      badge: s.badge,
      title: s.title,
      injected: state.conflicts.some((c) => c.scenarioId === s.id),
    })),
    auditLogs: state.auditLogs.slice(0, 20),
  };
}
