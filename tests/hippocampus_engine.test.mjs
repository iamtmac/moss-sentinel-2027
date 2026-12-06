import test from "node:test";
import assert from "node:assert/strict";

import { createDefaultRules } from "../src/data/industry_catalog.mjs";
import { analyzeDocument } from "../src/engine/risk_engine.mjs";
import {
  computeActRActivation,
  createInitialHippocampusState,
  injectConflictEvent,
  evaluateCustomConflict,
  proposeRuleFromConflict,
  reviewProposal,
  rollbackCommittedRule,
  getHippocampusSnapshot,
} from "../src/engine/hippocampus_engine.mjs";

test("ACT-R 公式：左脑情景节点随时间严格衰减，右脑固化铁律永久锁定不衰减", () => {
  const recent = computeActRActivation([1, 6]);
  const aged = computeActRActivation([480, 620]);

  assert.ok(recent.activation > aged.activation);
  assert.ok(recent.vitality > aged.vitality);
  assert.ok(aged.vitality >= 0.22 && recent.vitality <= 1.0);

  const state = createInitialHippocampusState();
  const snap = getHippocampusSnapshot(state);
  assert.ok(snap.leftNodes.length >= 6);
  assert.ok(snap.rightNodes.length >= 6);
  assert.ok(snap.rightNodes.every((n) => n.locked === true && n.vitality === 1));
});

test("预设剧本注入触发 2-hop 实体碰撞，产出三源原话时间戳/URI 铁证卡与电弧路径", () => {
  const state = createInitialHippocampusState();
  const res = injectConflictEvent(state, { scenarioId: "cq-rush-price-conflict" });

  assert.ok(res.conflict);
  assert.equal(res.conflict.threeSources.length, 3);
  const channels = new Set(res.conflict.threeSources.map((s) => s.channel));
  assert.deepEqual(channels, new Set(["email", "chat", "meeting"]));

  for (const src of res.conflict.threeSources) {
    assert.ok(src.timestamp && src.timestamp.length >= 10);
    assert.ok(/^(mail|chat|meeting):\/\//.test(src.uri));
    assert.ok(src.quote.length > 10);
  }
  assert.ok(res.conflict.arcs.length >= 2);
});

test("评委自由输入制造口语一句话：实时提取压期天数与原价冲突并拉起双脑电弧", () => {
  const state = createInitialHippocampusState();
  const res = evaluateCustomConflict(state, {
    messageText: "周工，MO-CQ-260W 这单客户要求交期提前 4 天还按原价不加急费，赶紧安排机台！",
    industry: "manufacturing",
  });

  assert.equal(res.detected, true);
  assert.ok(res.conflict);
  assert.equal(res.conflict.industry, "manufacturing");
  assert.equal(res.conflict.extractedSignals.rushDays, 4);
  assert.ok(res.conflict.extractedSignals.intents.includes("压期不加价"));
  assert.equal(res.conflict.threeSources.length, 3);
  assert.ok(res.conflict.arcs.length >= 2);
  assert.ok(res.conflict.threeSources.some((s) => s.quote.includes("交期提前 4 天")));
});

test("评委自由输入外贸口语一句话：实时提取 Bellini O/A 60 天免定金冲突并穿透右脑铁律", () => {
  const state = createInitialHippocampusState();
  const res = evaluateCustomConflict(state, {
    messageText: "Bellini 这单想改 O/A 60 天免定金先装中欧班列走货，说邮件聊过。",
    industry: "trade",
  });

  assert.equal(res.detected, true);
  assert.equal(res.conflict.industry, "trade");
  assert.ok(res.conflict.extractedSignals.intents.includes("免定金/赊销放账"));
  assert.ok(res.conflict.hopTrace.hop2RightNodes.some((r) => r.nodeId === "R-TR-01"));
  assert.ok(res.conflict.arcs.some((a) => a.toId === "R-TR-01"));
});

test("Fail-Closed 边界：自由输入正常无冲突消息时返回 detected=false，不误拉电弧", () => {
  const state = createInitialHippocampusState();
  const res = evaluateCustomConflict(state, {
    messageText: "下午两点在会议室正常同步本周质量报表，所有条款按原合同执行。",
    industry: "manufacturing",
  });

  assert.equal(res.detected, false);
  assert.equal(res.conflict, null);
  assert.equal(state.conflicts.length, 0);
});

test("自由输入冲突 ➔ 提炼候选规则 ➔ 主管双人分步审批固化入右脑 ➔ 一键撤销回滚", () => {
  const state = createInitialHippocampusState();
  const rules = createDefaultRules();

  const evaluated = evaluateCustomConflict(state, {
    messageText: "周工，MO-CQ-260W 这单客户要求交期提前 4 天还按原价不加急费。",
    industry: "manufacturing",
  });
  const proposal = proposeRuleFromConflict(state, evaluated.conflict.id);
  assert.equal(proposal.status, "DRAFT");

  const step1 = reviewProposal(state, rules, proposal.id, {
    stage: "first",
    reviewer: "法务风控主管 · 周审",
  });
  assert.equal(step1.proposal.status, "FIRST_SIGNED");
  assert.equal(step1.promotedRule, null);

  const step2 = reviewProposal(state, rules, proposal.id, {
    stage: "second",
    reviewer: "制造中心厂长 · 陈批",
  });
  assert.equal(step2.proposal.status, "COMMITTED");
  assert.ok(step2.promotedRule);
  assert.ok(rules.some((r) => r.id === step2.promotedRule.id));
  assert.ok(state.rightNodes.some((n) => n.ruleId === step2.promotedRule.id && n.locked));

  // 新固化规则在 0-Token 内核立即可拦截
  const scan = analyzeDocument("客户要求交期提前 4 天且按原价不加急费。", rules);
  assert.ok(scan.hits.some((h) => h.ruleId === step2.promotedRule.id));

  // 一键撤销回滚
  const rolled = rollbackCommittedRule(state, rules, step2.promotedRule.id);
  assert.equal(rolled.rolledBackRuleId, step2.promotedRule.id);
  assert.ok(!rules.some((r) => r.id === step2.promotedRule.id));
  assert.ok(!state.rightNodes.some((n) => n.ruleId === step2.promotedRule.id));
});

test("主管审批支持拒绝并丢弃候选规则，不污染右脑与规则库", () => {
  const state = createInitialHippocampusState();
  const rules = createDefaultRules();
  const beforeRuleCount = rules.length;

  const injected = injectConflictEvent(state, { scenarioId: "trade-oa-voice-conflict" });
  const proposal = proposeRuleFromConflict(state, injected.conflict.id);

  const rejected = reviewProposal(state, rules, proposal.id, {
    decision: "reject",
    reviewer: "外贸总监 · 林审",
    reason: "单次口误核实，不上升为通用规则。",
  });

  assert.equal(rejected.proposal.status, "REJECTED");
  assert.equal(rules.length, beforeRuleCount);
});
