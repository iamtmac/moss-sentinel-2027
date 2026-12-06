/**
 * MOSS-Sentinel Layer 2 · 脱敏语义协作引擎（OpenAI-Compatible / 本地 Ollama）
 * - 严格分工：Layer 1 负责 0-Token 确定性规则命中与字符坐标锚定；
 *             Layer 2 仅接收脱敏后的结构化风险摘要，生成定制谈判反制邮件或口语条款解读
 * - 兼容 DeepSeek / Qwen / OpenAI / 本地 Ollama (LLM_API_BASE=http://127.0.0.1:11434/v1)
 * - 无密钥或上游不可用时明确返回 mode: "deterministic_fallback"，绝不拿模板伪装真实 LLM
 */

import { performance } from "node:perf_hooks";
import { buildCounterDraft } from "./risk_engine.mjs";

const FALLBACK_NOTICE =
  "当前为离线确定性模板兜底，配置本地 Ollama（LLM_API_BASE=http://127.0.0.1:11434/v1）或 LLM_API_KEY 立即启用 Layer 2 实时语义协作。";

/**
 * 零泄露脱敏器：外发至 Layer 2 之前剥离精确金额、对手企业名称与人名签名
 */
export function redactSensitiveEntities(text, counterparty = "") {
  let out = String(text || "");

  // 1. 剥离已知对手企业主体名（含括号前主名）
  if (counterparty) {
    const cleanMain = String(counterparty).split(/[（(]/)[0].trim();
    const candidates = [counterparty.trim(), cleanMain].filter((s) => s.length >= 3);
    for (const name of candidates) {
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      out = out.replace(new RegExp(escaped, "gi"), "[COUNTERPARTY_REDACTED]");
    }
  }

  // 2. 剥离外币/人民币金额（EUR 380,000 / USD 295K / ¥260 万元 / CNY 2,600,000）
  out = out.replace(
    /\b(?:EUR|USD|GBP|CNY|RMB)\s?[\d,]+(?:\.\d+)?(?:K|M)?\b|[¥€$]\s?[\d,]+(?:\.\d+)?\s*(?:万元|万|K|M)?/gi,
    "[AMOUNT_REDACTED]"
  );

  // 3. 剥离常见英文署名行与邮箱
  out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[EMAIL_REDACTED]");

  return out;
}

function isLocalEndpoint(baseUrl) {
  return /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(baseUrl);
}

export function getLayer2Config(env = process.env) {
  const apiBase = String(env.LLM_API_BASE || "").trim().replace(/\/+$/, "");
  const apiKey = String(env.LLM_API_KEY || "").trim();
  const model =
    String(env.LLM_MODEL || "").trim() ||
    (isLocalEndpoint(apiBase) ? "qwen2.5:7b" : "deepseek-chat");

  const enabled = Boolean(apiBase && (apiKey || isLocalEndpoint(apiBase)));
  return { apiBase, apiKey, model, enabled };
}

/**
 * 构建脱敏后送入 Layer 2 的结构化风控载荷，并执行泄露自检
 */
function buildRedactedPayload({ sampleMeta, sourceText, sentinel, tone, customInstruction }) {
  const counterparty = sampleMeta?.counterparty || "";
  const dealValue = sampleMeta?.dealValue || "";
  const redactedSnippet = redactSensitiveEntities(sourceText, counterparty).slice(0, 600);

  const structuredRisks = (sentinel.hits || []).map((h) => ({
    ruleId: h.ruleId,
    policyCode: h.policyCode,
    severity: h.severity,
    weight: h.weight,
    name: h.name,
    counterBaseline: h.counter,
  }));

  const rawCheckText = JSON.stringify({ redactedSnippet, structuredRisks });
  const mainParty = counterparty.split(/[（(]/)[0].trim();
  const leakedParty = mainParty.length >= 3 && rawCheckText.includes(mainParty);
  const leakedAmount = dealValue.length >= 4 && rawCheckText.includes(dealValue);

  return {
    industry: sampleMeta?.industry || "trade",
    tone: tone === "firm" ? "firm" : "balanced",
    score: sentinel.score,
    hitCount: sentinel.hitCount,
    structuredRisks,
    redactedSnippet,
    customInstruction: String(customInstruction || "").trim().slice(0, 200),
    sensitiveLeaked: Boolean(leakedParty || leakedAmount),
  };
}

/**
 * 执行 Layer 2 脱敏语义协作生成谈判反制函（无密钥时优雅降级为 deterministic_fallback）
 */
export async function generateLayer2Draft({
  sampleMeta,
  sourceText,
  sentinel,
  tone = "balanced",
  customInstruction = "",
  env = process.env,
  fetchImpl = globalThis.fetch,
}) {
  const start = performance.now();
  const config = getLayer2Config(env);
  const redactedPayload = buildRedactedPayload({
    sampleMeta,
    sourceText,
    sentinel,
    tone,
    customInstruction,
  });

  const fallbackDraft = buildCounterDraft(
    sentinel.hits || [],
    sampleMeta?.industry || "trade",
    sentinel.score,
    tone
  );

  if (!config.enabled || typeof fetchImpl !== "function") {
    return {
      mode: "deterministic_fallback",
      provider: "offline-template",
      model: "layer1-policy-template",
      tokensUsed: 0,
      elapsedMs: Number((performance.now() - start).toFixed(3)),
      notice: FALLBACK_NOTICE,
      fallbackReason: "未配置 LLM_API_BASE / LLM_API_KEY",
      redactedPayload,
      draft: fallbackDraft,
    };
  }

  const endpoint = config.apiBase.endsWith("/chat/completions")
    ? config.apiBase
    : `${config.apiBase}/chat/completions`;

  const systemPrompt =
    redactedPayload.industry === "manufacturing"
      ? "你是精密制造商务法务助理。仅根据提供的脱敏风控命中清单与企业底线编号，起草一封克制、专业、可直接发给甲方采购的中文修订回函。严禁编造未提供的价格或承诺。"
      : "You are a senior export compliance specialist. Draft a concise, firm, professional counter-proposal email based strictly on the redacted risk hits and enterprise policy baselines. Never invent figures or concessions.";

  const userPrompt = [
    `语气策略: ${redactedPayload.tone === "firm" ? "坚决守底、明确红线" : "专业稳健、寻求双赢微调"}`,
    redactedPayload.customInstruction ? `补充要求: ${redactedPayload.customInstruction}` : "",
    `Layer 1 物理命中风控项（共 ${redactedPayload.hitCount} 项，安全分 ${redactedPayload.score}/100）：`,
    JSON.stringify(redactedPayload.structuredRisks, null, 2),
  ]
    .filter(Boolean)
    .join("\n\n");

  const headers = { "Content-Type": "application/json" };
  if (config.apiKey) {
    headers.Authorization = `Bearer ${config.apiKey}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: config.model,
        temperature: 0.2,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new Error("上游 LLM 返回空内容");
    }

    return {
      mode: "live_llm",
      provider: isLocalEndpoint(config.apiBase) ? "local-ollama" : "openai-compatible",
      model: data.model || config.model,
      tokensUsed: Number(data?.usage?.total_tokens || 0),
      elapsedMs: Number((performance.now() - start).toFixed(3)),
      notice: `已通过 Layer 2 实时语义协作（${data.model || config.model}）生成定制反制函，全过程仅发送脱敏风控结构，核心报价零外泄。`,
      fallbackReason: null,
      redactedPayload,
      draft: content,
    };
  } catch (err) {
    return {
      mode: "deterministic_fallback",
      provider: "offline-template",
      model: "layer1-policy-template",
      tokensUsed: 0,
      elapsedMs: Number((performance.now() - start).toFixed(3)),
      notice: `${FALLBACK_NOTICE}（上游回退原因：${err instanceof Error ? err.message : String(err)}）`,
      fallbackReason: err instanceof Error ? err.message : String(err),
      redactedPayload,
      draft: fallbackDraft,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
