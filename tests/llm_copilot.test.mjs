import test from "node:test";
import assert from "node:assert/strict";

import { DEFAULT_SAMPLES, createDefaultRules } from "../src/data/industry_catalog.mjs";
import { analyzeDocument } from "../src/engine/risk_engine.mjs";
import {
  redactSensitiveEntities,
  generateLayer2Draft,
} from "../src/engine/llm_copilot.mjs";

test("Layer 2 脱敏前置器：彻底剥离真实交易金额与对手企业名称，零商业机密外传", () => {
  const sample = DEFAULT_SAMPLES.find((s) => s.id === "trade-eu-380k");
  const redacted = redactSensitiveEntities(sample.inquiryText, sample.counterparty);

  assert.ok(!redacted.includes("EUR 380,000"));
  assert.ok(!redacted.includes("Bellini Casa S.r.l."));
  assert.ok(redacted.includes("[AMOUNT_REDACTED]"));
  assert.ok(redacted.includes("[COUNTERPARTY_REDACTED]"));
});

test("Layer 2 无密钥冷启动：明确返回 deterministic_fallback 与接入提示，不伪装成真实 LLM", async () => {
  const rules = createDefaultRules();
  const sample = DEFAULT_SAMPLES.find((s) => s.id === "mfg-cq-260w");
  const sentinel = analyzeDocument(sample.inquiryText, rules, { industry: "manufacturing" });

  const out = await generateLayer2Draft({
    sampleMeta: sample,
    sourceText: sample.inquiryText,
    sentinel,
    tone: "firm",
    env: {},
  });

  assert.equal(out.mode, "deterministic_fallback");
  assert.ok(out.notice.includes("离线确定性模板兜底"));
  assert.ok(out.notice.includes("Ollama"));
  assert.ok(out.draft.includes("CQ-MFG-01"));
  assert.equal(out.redactedPayload.sensitiveLeaked, false);
});

test("Layer 2 配置本地 Ollama / OpenAI-Compatible 端点时发起真实脱敏请求并返回 live_llm", async () => {
  const rules = createDefaultRules();
  const sample = DEFAULT_SAMPLES.find((s) => s.id === "trade-eu-380k");
  const sentinel = analyzeDocument(sample.inquiryText, rules, { industry: "trade" });

  let capturedUrl = null;
  let capturedBody = null;
  const fakeFetch = async (url, init) => {
    capturedUrl = url;
    capturedBody = JSON.parse(init.body);
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          model: "qwen2.5:7b",
          usage: { total_tokens: 312 },
          choices: [
            {
              message: {
                content:
                  "Dear Partner, based on enterprise policy WL-POL-01/02/03, we propose CIF Genoa, 30% T/T + 70% L/C at sight, and AATCC Grade 4.",
              },
            },
          ],
        };
      },
    };
  };

  const out = await generateLayer2Draft({
    sampleMeta: sample,
    sourceText: sample.inquiryText,
    sentinel,
    tone: "balanced",
    env: {
      LLM_API_BASE: "http://127.0.0.1:11434/v1",
      LLM_MODEL: "qwen2.5:7b",
    },
    fetchImpl: fakeFetch,
  });

  assert.equal(out.mode, "live_llm");
  assert.equal(capturedUrl, "http://127.0.0.1:11434/v1/chat/completions");
  assert.equal(capturedBody.model, "qwen2.5:7b");
  // 验证发往上游模型的消息中绝不含真实金额或真实客户名
  const sentJson = JSON.stringify(capturedBody.messages);
  assert.ok(!sentJson.includes("380,000"));
  assert.ok(!sentJson.includes("Bellini Casa"));
  assert.equal(out.tokensUsed, 312);
});

test("Layer 2 上游接口异常或超时时自动降级回 deterministic_fallback，保证业务不断链", async () => {
  const rules = createDefaultRules();
  const sample = DEFAULT_SAMPLES.find((s) => s.id === "trade-eu-380k");
  const sentinel = analyzeDocument(sample.inquiryText, rules, { industry: "trade" });

  const failingFetch = async () => {
    throw new Error("ECONNREFUSED 127.0.0.1:11434");
  };

  const out = await generateLayer2Draft({
    sampleMeta: sample,
    sourceText: sample.inquiryText,
    sentinel,
    env: {
      LLM_API_BASE: "http://127.0.0.1:11434/v1",
      LLM_MODEL: "qwen2.5:7b",
    },
    fetchImpl: failingFetch,
  });

  assert.equal(out.mode, "deterministic_fallback");
  assert.ok(out.fallbackReason.includes("ECONNREFUSED"));
  assert.ok(out.draft.length > 30);
});
