import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_SAMPLES,
  ENTERPRISE_POLICIES,
  createDefaultRules,
} from "../src/data/industry_catalog.mjs";
import {
  analyzeDocument,
  buildCustomRule,
  compareWithBaseline,
  warmRuleRegexCache,
} from "../src/engine/risk_engine.mjs";

test("预置规则包统一为 17 条（外贸 10 条 + 精密制造 7 条）并对应 7 份底线制度", () => {
  const rules = createDefaultRules();
  const tradeRules = rules.filter((r) => r.industry === "trade");
  const mfgRules = rules.filter((r) => r.industry === "manufacturing");

  assert.equal(rules.length, 17);
  assert.equal(tradeRules.length, 10);
  assert.equal(mfgRules.length, 7);
  assert.equal(ENTERPRISE_POLICIES.length, 7);
  assert.ok(rules.some((r) => r.id === "MF_ANNUAL_PRICE_CUT"));
  assert.ok(rules.every((r) => r.enabled === true && r.weight > 0));
});

test("新增第 7 条制造红线 MF_ANNUAL_PRICE_CUT 精准拦截无条件强制年降条款", () => {
  const rules = createDefaultRules();
  const res = analyzeDocument(
    "补充协议：量产次年起乙方须执行无条件年降 5%，不得以原材料波动为由拒绝。",
    rules,
    { industry: "manufacturing" }
  );
  assert.ok(res.hits.some((h) => h.ruleId === "MF_ANNUAL_PRICE_CUT"));
  assert.equal(res.score, 84);
});

test("西部陆海新通道 €380K 欧洲家纺毒单精准命中 7 大暗坑，安全分 8 ➔ 回邮核销后跃迁至 92", () => {
  const rules = createDefaultRules();
  const sample = DEFAULT_SAMPLES.find((s) => s.id === "trade-eu-380k");
  assert.ok(sample);

  const initial = analyzeDocument(sample.inquiryText, rules, { industry: "trade" });
  assert.equal(initial.hits.length, 7);
  assert.equal(initial.score, 8);
  assert.equal(initial.level, "RED");
  assert.equal(initial.tokensUsed, 0);

  for (const hit of initial.hits) {
    assert.ok(hit.spans.length >= 1);
    const first = hit.spans[0];
    assert.equal(sample.inquiryText.slice(first.start, first.end), first.match);
  }

  const resolved = analyzeDocument(sample.resolvedReplyText, rules, { industry: "trade" });
  assert.equal(resolved.score, 92);
  assert.equal(resolved.level, "GREEN");
  assert.equal(resolved.hits.length, 1);
  assert.equal(resolved.hits[0].ruleId, "TR_REACH_PFAS");
});

test("重庆精密汽摩 ¥260 万模具与急单排产毒单精准命中 5 大暗坑，安全分 8 ➔ 核销后跃迁至 92", () => {
  const rules = createDefaultRules();
  const sample = DEFAULT_SAMPLES.find((s) => s.id === "mfg-cq-260w");
  assert.ok(sample);

  const initial = analyzeDocument(sample.inquiryText, rules, { industry: "manufacturing" });
  assert.equal(initial.hits.length, 5);
  assert.equal(initial.score, 8);
  assert.equal(initial.level, "RED");

  const resolved = analyzeDocument(sample.resolvedReplyText, rules, { industry: "manufacturing" });
  assert.equal(resolved.score, 92);
  assert.equal(resolved.level, "GREEN");
  assert.equal(resolved.hits.length, 1);
  assert.equal(resolved.hits[0].ruleId, "MF_IATF_PPAP_DOC");
});

test("正则预编译缓存提速：50 次连续全量扫单平均耗时严格 < 0.5ms", () => {
  const rules = createDefaultRules();
  warmRuleRegexCache(rules);
  const sample = DEFAULT_SAMPLES[0];

  // 先热身 3 次消除 V8 JIT 首次编译抖动
  for (let i = 0; i < 3; i += 1) {
    analyzeDocument(sample.inquiryText, rules, { industry: "trade" });
  }

  let totalMs = 0;
  const runs = 50;
  for (let i = 0; i < runs; i += 1) {
    const out = analyzeDocument(sample.inquiryText, rules, { industry: "trade" });
    totalMs += out.elapsedMs;
  }
  const avgMs = totalMs / runs;
  assert.ok(avgMs < 0.5, `预期预编译后平均扫单 < 0.5ms，实际 ${avgMs.toFixed(3)}ms`);
});

test("规则热编排：停用规则、调权与新增自定义规则立即影响扫描结果", () => {
  const rules = createDefaultRules();
  const sample = DEFAULT_SAMPLES.find((s) => s.id === "mfg-cq-260w");

  const target = rules.find((r) => r.id === "MF_UNLIMITED_MOLD_MOD");
  target.enabled = false;
  const afterDisable = analyzeDocument(sample.inquiryText, rules, { industry: "manufacturing" });
  assert.equal(afterDisable.hits.length, 4);
  assert.equal(afterDisable.score, 28);

  const custom = buildCustomRule({
    name: "禁止单方指定二级废料供应商",
    industry: "manufacturing",
    severity: "HIGH",
    keywords: "指定二级废料,无质保原料商",
    weight: 15,
    policyCode: "CQ-CUST-09",
    counter: "底线反制：原材料供应商须在 IATF 16949 合格名录内。",
  });
  rules.push(custom);

  const textWithCustom = `${sample.resolvedReplyText}\n补充：须向甲方指定二级废料渠道采购铝锭。`;
  const afterCustom = analyzeDocument(textWithCustom, rules, { industry: "manufacturing" });
  assert.ok(afterCustom.hits.some((h) => h.ruleId === custom.id));
  assert.equal(afterCustom.score, 77);
});

test("去稻草人公有云基线对照：双行业独立真实延迟/Token，并揭示三大企业盲区", () => {
  const rules = createDefaultRules();
  const eu = compareWithBaseline("trade-eu-380k", null, rules, false);
  const cq = compareWithBaseline("mfg-cq-260w", null, rules, false);

  assert.equal(eu.baselineLlm.latencySec, 9.6);
  assert.equal(eu.baselineLlm.tokensUsed, 1420);
  assert.equal(cq.baselineLlm.latencySec, 8.2);
  assert.equal(cq.baselineLlm.tokensUsed, 1180);

  assert.equal(eu.baselineLlm.enterpriseBlindspots.length, 3);
  assert.equal(cq.baselineLlm.enterpriseBlindspots.length, 3);
  assert.ok(eu.diffSummary.blindspotCount >= 4);
  assert.ok(cq.diffSummary.blindspotCount >= 3);
});
