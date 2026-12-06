import test from "node:test";
import assert from "node:assert/strict";

import { createSentinelServer } from "../src/server.mjs";

async function startTestServer() {
  const { server } = createSentinelServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    baseUrl,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

async function apiJson(baseUrl, path, { method = "GET", sessionId = "judge-alpha", body } = {}) {
  const headers = { "X-Session-Id": sessionId };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, headers: res.headers, data };
}

test("HTTP 契约：健康探针、17 条规则初始化、同屏对照 8 ➔ 92 核销与行业切换", async () => {
  const srv = await startTestServer();
  try {
    const health = await apiJson(srv.baseUrl, "/api/health");
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);
    assert.equal(health.data.service, "MOSS-Sentinel 2027");

    const boot = await apiJson(srv.baseUrl, "/api/bootstrap");
    assert.equal(boot.status, 200);
    assert.equal(boot.data.rules.length, 17);
    assert.equal(boot.data.policies.length, 7);
    assert.equal(boot.data.samples.length, 2);

    const sw = await apiJson(srv.baseUrl, "/api/session/industry", {
      method: "POST",
      body: { industry: "manufacturing" },
    });
    assert.equal(sw.status, 200);
    assert.equal(sw.data.industry, "manufacturing");
    assert.equal(sw.data.activeSampleId, "mfg-cq-260w");

    const analyze = await apiJson(srv.baseUrl, "/api/compare/analyze", {
      method: "POST",
      body: { sampleId: "mfg-cq-260w" },
    });
    assert.equal(analyze.status, 200);
    assert.equal(analyze.data.sentinel.score, 8);
    assert.equal(analyze.data.sentinel.hits.length, 5);
    assert.ok(
      analyze.data.sentinel.elapsedMs < 1.0,
      `冷启动首扫应经 JIT 预热低于 1.0ms，实测 ${analyze.data.sentinel.elapsedMs}ms`
    );

    const resolved = await apiJson(srv.baseUrl, "/api/compare/resolve", {
      method: "POST",
      body: { sampleId: "mfg-cq-260w", resolved: true },
    });
    assert.equal(resolved.status, 200);
    assert.equal(resolved.data.beforeScore, 8);
    assert.equal(resolved.data.afterScore, 92);
    assert.equal(resolved.data.sentinel.level, "GREEN");
  } finally {
    await srv.close();
  }
});

test("HTTP 契约：POST /api/copilot/draft 执行 Layer 2 脱敏语义协作并支持离线优雅降级", async () => {
  const srv = await startTestServer();
  try {
    const res = await apiJson(srv.baseUrl, "/api/copilot/draft", {
      method: "POST",
      body: { sampleId: "trade-eu-380k", tone: "firm" },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.ok, true);
    assert.ok(["deterministic_fallback", "live_llm"].includes(res.data.mode));
    assert.equal(res.data.redactedPayload.sensitiveLeaked, false);
    assert.ok(res.data.draft.length > 40);
  } finally {
    await srv.close();
  }
});

test("HTTP 契约：POST /api/hippocampus/evaluate-custom 支持评委自由输入一句话触发碰撞与审批回滚", async () => {
  const srv = await startTestServer();
  try {
    const evalRes = await apiJson(srv.baseUrl, "/api/hippocampus/evaluate-custom", {
      method: "POST",
      sessionId: "judge-custom",
      body: {
        messageText: "周工，MO-CQ-260W 这单客户要求交期提前 4 天还按原价不加急费",
        industry: "manufacturing",
      },
    });
    assert.equal(evalRes.status, 200);
    assert.equal(evalRes.data.detected, true);
    assert.equal(evalRes.data.conflict.extractedSignals.rushDays, 4);
    assert.equal(evalRes.data.conflict.threeSources.length, 3);

    // 无冲突正常文本返回 detected: false
    const cleanRes = await apiJson(srv.baseUrl, "/api/hippocampus/evaluate-custom", {
      method: "POST",
      sessionId: "judge-custom",
      body: { messageText: "明天上午十点例行质量复盘会，按原协议推进。" },
    });
    assert.equal(cleanRes.status, 200);
    assert.equal(cleanRes.data.detected, false);
  } finally {
    await srv.close();
  }
});

test("多评委 X-Session-Id 并发隔离：规则热编排、海马体审批固化与回滚互不污染", async () => {
  const srv = await startTestServer();
  try {
    const added = await apiJson(srv.baseUrl, "/api/rules", {
      method: "POST",
      sessionId: "judge-A",
      body: {
        name: "禁止无条件账期顺延",
        industry: "trade",
        severity: "HIGH",
        keywords: "自动顺延60天,无条件延期付款",
        weight: 18,
        counter: "底线反制：账期顺延须经财务总监书面签批。",
      },
    });
    assert.equal(added.status, 201);
    const customRuleId = added.data.rule.id;

    const patched = await apiJson(srv.baseUrl, `/api/rules/${customRuleId}`, {
      method: "PATCH",
      sessionId: "judge-A",
      body: { weight: 25 },
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.data.rule.weight, 25);

    const rulesB = await apiJson(srv.baseUrl, "/api/rules", { sessionId: "judge-B" });
    assert.equal(rulesB.status, 200);
    assert.equal(rulesB.data.rules.length, 17);

    const inj = await apiJson(srv.baseUrl, "/api/hippocampus/inject", {
      method: "POST",
      sessionId: "judge-A",
      body: { scenarioId: "cq-rush-price-conflict" },
    });
    const prop = await apiJson(srv.baseUrl, "/api/hippocampus/propose", {
      method: "POST",
      sessionId: "judge-A",
      body: { conflictId: inj.data.conflict.id },
    });
    const approved = await apiJson(
      srv.baseUrl,
      `/api/hippocampus/proposals/${prop.data.proposal.id}/approve`,
      { method: "POST", sessionId: "judge-A", body: { stage: "dual" } }
    );
    assert.equal(approved.status, 200);
    const promotedRuleId = approved.data.promotedRule.id;

    const rulesA = await apiJson(srv.baseUrl, "/api/rules", { sessionId: "judge-A" });
    assert.equal(rulesA.data.rules.length, 19);

    const rolled = await apiJson(
      srv.baseUrl,
      `/api/hippocampus/rollback/${promotedRuleId}`,
      { method: "POST", sessionId: "judge-A" }
    );
    assert.equal(rolled.status, 200);

    const resetA = await apiJson(srv.baseUrl, "/api/session/reset", {
      method: "POST",
      sessionId: "judge-A",
    });
    assert.equal(resetA.status, 200);
    assert.equal(resetA.data.bootstrap.rules.length, 17);
    assert.equal(resetA.data.bootstrap.hippocampus.conflicts.length, 0);

    const badRule = await apiJson(srv.baseUrl, "/api/rules", {
      method: "POST",
      sessionId: "judge-A",
      body: { name: "非法正则测试", pattern: "/[unclosed/gi", weight: 10 },
    });
    assert.equal(badRule.status, 400);
  } finally {
    await srv.close();
  }
});
