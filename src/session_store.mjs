/**
 * 按 X-Session-Id 隔离的多评委并发会话状态仓
 * - 零第三方依赖纯内存 Map + LRU 上限保护（防并发压测无限膨胀）
 * - 每个会话独立持有行业视角、规则编排状态、核销状态与海马体双脑演化图谱
 */

import {
  DEFAULT_SAMPLES,
  ENTERPRISE_POLICIES,
  createDefaultRules,
} from "./data/industry_catalog.mjs";
import { compareWithBaseline } from "./engine/risk_engine.mjs";
import {
  createInitialHippocampusState,
  getHippocampusSnapshot,
} from "./engine/hippocampus_engine.mjs";

const MAX_SESSIONS = 200;

function sanitizeSessionId(raw) {
  const cleaned = String(raw || "default")
    .trim()
    .replace(/[^A-Za-z0-9._-]/g, "")
    .slice(0, 64);
  return cleaned || "default";
}

function createFreshSession(sessionId) {
  return {
    sessionId,
    createdAt: Date.now(),
    lastAccessAt: Date.now(),
    industry: "trade",
    activeSampleId: "trade-eu-380k",
    resolvedSamples: {},
    rules: createDefaultRules(),
    hippocampus: createInitialHippocampusState(),
  };
}

export class SessionStore {
  constructor() {
    this.sessions = new Map();
  }

  getOrCreate(rawSessionId) {
    const id = sanitizeSessionId(rawSessionId);
    let session = this.sessions.get(id);
    if (!session) {
      if (this.sessions.size >= MAX_SESSIONS) {
        // 淘汰最久未访问会话
        let oldestKey = null;
        let oldestTs = Infinity;
        for (const [k, v] of this.sessions.entries()) {
          if (v.lastAccessAt < oldestTs) {
            oldestTs = v.lastAccessAt;
            oldestKey = k;
          }
        }
        if (oldestKey) this.sessions.delete(oldestKey);
      }
      session = createFreshSession(id);
      this.sessions.set(id, session);
    }
    session.lastAccessAt = Date.now();
    return session;
  }

  reset(rawSessionId) {
    const id = sanitizeSessionId(rawSessionId);
    const fresh = createFreshSession(id);
    this.sessions.set(id, fresh);
    return fresh;
  }

  count() {
    return this.sessions.size;
  }

  summarizeRules(rules) {
    const enabledCount = rules.filter((r) => r.enabled).length;
    const tradeCount = rules.filter((r) => r.industry === "trade").length;
    const mfgCount = rules.filter((r) => r.industry === "manufacturing").length;
    const customCount = rules.filter((r) => !r.builtin).length;
    return {
      total: rules.length,
      enabledCount,
      tradeCount,
      mfgCount,
      customCount,
    };
  }

  buildBootstrapPayload(session) {
    const resolved = Boolean(session.resolvedSamples[session.activeSampleId]);
    const initialCompare = compareWithBaseline(
      session.activeSampleId,
      null,
      session.rules,
      resolved
    );
    return {
      sessionId: session.sessionId,
      industry: session.industry,
      activeSampleId: session.activeSampleId,
      resolvedSamples: { ...session.resolvedSamples },
      samples: DEFAULT_SAMPLES.map((s) => ({
        id: s.id,
        industry: s.industry,
        badge: s.badge,
        title: s.title,
        counterparty: s.counterparty,
        dealValue: s.dealValue,
        channel: s.channel,
        inquiryText: s.inquiryText,
        resolvedReplyText: s.resolvedReplyText,
      })),
      policies: ENTERPRISE_POLICIES,
      rules: session.rules.map((r) => ({ ...r })),
      rulesSummary: this.summarizeRules(session.rules),
      initialCompare,
      hippocampus: getHippocampusSnapshot(session.hippocampus),
    };
  }
}
