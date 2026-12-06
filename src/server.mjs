/**
 * MOSS-Sentinel 2027 零第三方依赖原生 Node.js HTTP 服务
 * - 默认监听 PORT=3020（支持环境变量覆盖）
 * - Layer 1 预编译 0-Token 确定性规则核 + Layer 2 脱敏 LLM 语义协作接口
 * - 支持多评委 X-Session-Id 并发隔离、规则热编排与三源海马体自由输入碰撞闭环
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  BUILTIN_RULES,
  DEFAULT_SAMPLES,
  createDefaultRules,
} from "./data/industry_catalog.mjs";
import {
  analyzeDocument,
  buildCustomRule,
  compareWithBaseline,
  warmRuleRegexCache,
} from "./engine/risk_engine.mjs";
import {
  generateLayer2Draft,
  getLayer2Config,
} from "./engine/llm_copilot.mjs";
import {
  injectConflictEvent,
  evaluateCustomConflict,
  proposeRuleFromConflict,
  reviewProposal,
  rollbackCommittedRule,
  getHippocampusSnapshot,
} from "./engine/hippocampus_engine.mjs";
import { SessionStore } from "./session_store.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, "../public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function sendJson(res, statusCode, payload, sessionId = null) {
  const body = JSON.stringify(payload);
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  };
  if (sessionId) {
    headers["X-Session-Id"] = sessionId;
  }
  res.writeHead(statusCode, headers);
  res.end(body);
}

async function readJsonBody(req) {
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > 512 * 1024) {
      throw new Error("请求体超过 512KB 上限");
    }
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  const raw = Buffer.concat(chunks).toString("utf-8").trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("请求体不是合法 JSON");
  }
}

function serveStaticFile(reqPath, res) {
  const relative = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
  const normalized = path.normalize(relative);
  if (normalized.startsWith("..") || path.isAbsolute(normalized)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  const fullPath = path.join(PUBLIC_DIR, normalized);
  if (!fullPath.startsWith(PUBLIC_DIR) || !fs.existsSync(fullPath)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  const stat = fs.statSync(fullPath);
  if (!stat.isFile()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  const ext = path.extname(fullPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  res.writeHead(200, {
    "Content-Type": contentType,
    "Cache-Control": ext === ".html" ? "no-store" : "no-cache",
  });
  fs.createReadStream(fullPath).pipe(res);
}

export function createSentinelServer() {
  warmRuleRegexCache(BUILTIN_RULES);
  // Startup V8 JIT warm-up on built-in samples so even the very first HTTP scan runs at sub-millisecond speed
  const warmRules = createDefaultRules();
  for (let i = 0; i < 12; i += 1) {
    for (const sample of DEFAULT_SAMPLES) {
      compareWithBaseline(sample.id, sample.inquiryText, warmRules, false);
      compareWithBaseline(sample.id, sample.resolvedReplyText, warmRules, true);
    }
  }
  const store = new SessionStore();

  const server = http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url || "/", "http://127.0.0.1");
    const pathname = parsedUrl.pathname;
    const method = (req.method || "GET").toUpperCase();

    if (!pathname.startsWith("/api/")) {
      if (method !== "GET" && method !== "HEAD") {
        res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Method Not Allowed");
        return;
      }
      serveStaticFile(pathname, res);
      return;
    }

    const sessionIdHeader =
      req.headers["x-session-id"] || parsedUrl.searchParams.get("sessionId");
    const session = store.getOrCreate(sessionIdHeader);

    try {
      // 1. 健康检查
      if (method === "GET" && pathname === "/api/health") {
        const l2 = getLayer2Config(process.env);
        sendJson(
          res,
          200,
          {
            ok: true,
            service: "MOSS-Sentinel 2027",
            version: "2.1.0",
            engineMode: "layer1-0token+layer2-copilot",
            builtinRuleCount: BUILTIN_RULES.length,
            layer2Configured: l2.enabled,
            layer2Model: l2.enabled ? l2.model : "deterministic_fallback",
            activeSessions: store.count(),
            port: Number(process.env.PORT || 3020),
          },
          session.sessionId
        );
        return;
      }

      // 2. 全量初始化快照
      if (method === "GET" && pathname === "/api/bootstrap") {
        const l2 = getLayer2Config(process.env);
        sendJson(
          res,
          200,
          {
            ...store.buildBootstrapPayload(session),
            layer2Status: {
              configured: l2.enabled,
              model: l2.enabled ? l2.model : "deterministic_fallback",
            },
          },
          session.sessionId
        );
        return;
      }

      // 3. 全局行业视角切换
      if (method === "POST" && pathname === "/api/session/industry") {
        const body = await readJsonBody(req);
        const industry =
          body.industry === "manufacturing" ? "manufacturing" : "trade";
        session.industry = industry;
        session.activeSampleId =
          industry === "manufacturing" ? "mfg-cq-260w" : "trade-eu-380k";
        sendJson(
          res,
          200,
          {
            ok: true,
            industry: session.industry,
            activeSampleId: session.activeSampleId,
            compare: compareWithBaseline(
              session.activeSampleId,
              null,
              session.rules,
              Boolean(session.resolvedSamples[session.activeSampleId])
            ),
          },
          session.sessionId
        );
        return;
      }

      // 4. 一键重置当前演示会话
      if (method === "POST" && pathname === "/api/session/reset") {
        const fresh = store.reset(session.sessionId);
        sendJson(
          res,
          200,
          {
            ok: true,
            sessionId: fresh.sessionId,
            bootstrap: store.buildBootstrapPayload(fresh),
          },
          fresh.sessionId
        );
        return;
      }

      // 5. 同屏对照分析
      if (method === "POST" && pathname === "/api/compare/analyze") {
        const body = await readJsonBody(req);
        const sampleId = body.sampleId || session.activeSampleId;
        const sample = DEFAULT_SAMPLES.find((s) => s.id === sampleId);
        if (sample) {
          session.activeSampleId = sample.id;
          session.industry = sample.industry;
        }
        const resolved =
          typeof body.resolved === "boolean"
            ? body.resolved
            : Boolean(session.resolvedSamples[session.activeSampleId]);
        const result = compareWithBaseline(
          session.activeSampleId,
          body.text,
          session.rules,
          resolved
        );
        sendJson(res, 200, result, session.sessionId);
        return;
      }

      // 6. 模拟买方/甲方让步回邮并核销（8 -> 92 红警翻绿）
      if (method === "POST" && pathname === "/api/compare/resolve") {
        const body = await readJsonBody(req);
        const sampleId = body.sampleId || session.activeSampleId;
        const sample =
          DEFAULT_SAMPLES.find((s) => s.id === sampleId) || DEFAULT_SAMPLES[0];
        session.activeSampleId = sample.id;
        session.industry = sample.industry;

        const targetResolved = body.resolved !== false;
        const beforeCompare = compareWithBaseline(
          sample.id,
          null,
          session.rules,
          false
        );
        session.resolvedSamples[sample.id] = targetResolved;
        const afterCompare = compareWithBaseline(
          sample.id,
          null,
          session.rules,
          targetResolved
        );

        sendJson(
          res,
          200,
          {
            ok: true,
            sampleId: sample.id,
            resolved: targetResolved,
            beforeScore: beforeCompare.sentinel.score,
            afterScore: afterCompare.sentinel.score,
            ...afterCompare,
          },
          session.sessionId
        );
        return;
      }

      // 7. Layer 2 脱敏语义协作：生成定制谈判反制函（无密钥时明确离线降级）
      if (method === "POST" && pathname === "/api/copilot/draft") {
        const body = await readJsonBody(req);
        const sampleId = body.sampleId || session.activeSampleId;
        const sample =
          DEFAULT_SAMPLES.find((s) => s.id === sampleId) || DEFAULT_SAMPLES[0];
        const resolved = Boolean(session.resolvedSamples[sample.id]);
        const sourceText =
          typeof body.text === "string" && body.text.trim().length > 0
            ? body.text
            : resolved
              ? sample.resolvedReplyText
              : sample.inquiryText;

        const sentinel = analyzeDocument(sourceText, session.rules, {
          industry: sample.industry,
        });

        const copilot = await generateLayer2Draft({
          sampleMeta: sample,
          sourceText,
          sentinel,
          tone: body.tone || "balanced",
          customInstruction: body.customInstruction || "",
        });

        sendJson(
          res,
          200,
          {
            ok: true,
            sampleId: sample.id,
            sentinelScore: sentinel.score,
            hitCount: sentinel.hitCount,
            ...copilot,
          },
          session.sessionId
        );
        return;
      }

      // 8. 规则列表
      if (method === "GET" && pathname === "/api/rules") {
        sendJson(
          res,
          200,
          {
            rules: session.rules,
            summary: store.summarizeRules(session.rules),
          },
          session.sessionId
        );
        return;
      }

      // 9. 一键还原默认 17 条规则包
      if (method === "POST" && pathname === "/api/rules/reset") {
        session.rules = createDefaultRules();
        session.hippocampus.rightNodes = session.hippocampus.rightNodes.filter(
          (n) => n.builtin
        );
        sendJson(
          res,
          200,
          {
            ok: true,
            rules: session.rules,
            summary: store.summarizeRules(session.rules),
          },
          session.sessionId
        );
        return;
      }

      // 10. 现场新增自定义规则
      if (method === "POST" && pathname === "/api/rules") {
        const body = await readJsonBody(req);
        const newRule = buildCustomRule(body);
        session.rules.push(newRule);
        sendJson(
          res,
          201,
          {
            ok: true,
            rule: newRule,
            rules: session.rules,
            summary: store.summarizeRules(session.rules),
          },
          session.sessionId
        );
        return;
      }

      // 11. 启停/调权单条规则 或 删除自定义规则
      const ruleMatch = pathname.match(/^\/api\/rules\/([^/]+)$/);
      if (ruleMatch) {
        const ruleId = decodeURIComponent(ruleMatch[1]);
        const idx = session.rules.findIndex((r) => r.id === ruleId);
        if (idx === -1) {
          sendJson(
            res,
            404,
            { ok: false, error: `未找到规则: ${ruleId}` },
            session.sessionId
          );
          return;
        }

        if (method === "PATCH") {
          const body = await readJsonBody(req);
          const rule = session.rules[idx];
          if (typeof body.enabled === "boolean") {
            rule.enabled = body.enabled;
          }
          if (body.weight !== undefined) {
            const w = Number(body.weight);
            if (!Number.isFinite(w) || w < 1 || w > 40) {
              throw new Error("扣分权重必须在 1 到 40 之间");
            }
            rule.weight = Math.round(w);
          }
          sendJson(
            res,
            200,
            {
              ok: true,
              rule,
              summary: store.summarizeRules(session.rules),
            },
            session.sessionId
          );
          return;
        }

        if (method === "DELETE") {
          const rule = session.rules[idx];
          if (rule.builtin) {
            sendJson(
              res,
              400,
              { ok: false, error: "内置行业标准规则不可删除，请使用启停开关控制" },
              session.sessionId
            );
            return;
          }
          session.rules.splice(idx, 1);
          session.hippocampus.rightNodes =
            session.hippocampus.rightNodes.filter((n) => n.ruleId !== ruleId);
          sendJson(
            res,
            200,
            {
              ok: true,
              deletedId: ruleId,
              summary: store.summarizeRules(session.rules),
            },
            session.sessionId
          );
          return;
        }
      }

      // 12. 三源海马体状态快照
      if (method === "GET" && pathname === "/api/hippocampus/state") {
        sendJson(
          res,
          200,
          getHippocampusSnapshot(session.hippocampus),
          session.sessionId
        );
        return;
      }

      // 13. 注入预设三源冲突事件
      if (method === "POST" && pathname === "/api/hippocampus/inject") {
        const body = await readJsonBody(req);
        const result = injectConflictEvent(session.hippocampus, {
          scenarioId: body.scenarioId,
          industry: body.industry || session.industry,
        });
        sendJson(
          res,
          200,
          {
            ok: true,
            conflict: result.conflict,
            alreadyInjected: result.alreadyInjected,
            hippocampus: getHippocampusSnapshot(session.hippocampus),
          },
          session.sessionId
        );
        return;
      }

      // 14. P1：评委自由输入一句话实时触发三源海马体 2-hop 冲突碰撞
      if (method === "POST" && pathname === "/api/hippocampus/evaluate-custom") {
        const body = await readJsonBody(req);
        const result = evaluateCustomConflict(session.hippocampus, {
          messageText: body.messageText,
          industry: body.industry || session.industry,
          channel: body.channel || "chat",
          speaker: body.speaker,
        });
        sendJson(
          res,
          200,
          {
            ok: true,
            ...result,
            hippocampus: getHippocampusSnapshot(session.hippocampus),
          },
          session.sessionId
        );
        return;
      }

      // 15. 提炼候选 0-Token 规则
      if (method === "POST" && pathname === "/api/hippocampus/propose") {
        const body = await readJsonBody(req);
        const proposal = proposeRuleFromConflict(
          session.hippocampus,
          body.conflictId
        );
        sendJson(
          res,
          200,
          {
            ok: true,
            proposal,
            hippocampus: getHippocampusSnapshot(session.hippocampus),
          },
          session.sessionId
        );
        return;
      }

      // 16. 主管双人审批门禁（通过固化 / 拒绝丢弃）
      const approveMatch = pathname.match(
        /^\/api\/hippocampus\/proposals\/([^/]+)\/approve$/
      );
      if (method === "POST" && approveMatch) {
        const proposalId = decodeURIComponent(approveMatch[1]);
        const body = await readJsonBody(req);
        const outcome = reviewProposal(
          session.hippocampus,
          session.rules,
          proposalId,
          body
        );
        sendJson(
          res,
          200,
          {
            ok: true,
            ...outcome,
            rulesSummary: store.summarizeRules(session.rules),
            hippocampus: getHippocampusSnapshot(session.hippocampus),
          },
          session.sessionId
        );
        return;
      }

      // 17. 一键撤销回滚已固化右脑规则
      const rollbackMatch = pathname.match(
        /^\/api\/hippocampus\/rollback\/([^/]+)$/
      );
      if (method === "POST" && rollbackMatch) {
        const ruleId = decodeURIComponent(rollbackMatch[1]);
        const outcome = rollbackCommittedRule(
          session.hippocampus,
          session.rules,
          ruleId
        );
        sendJson(
          res,
          200,
          {
            ok: true,
            ...outcome,
            rulesSummary: store.summarizeRules(session.rules),
            hippocampus: getHippocampusSnapshot(session.hippocampus),
          },
          session.sessionId
        );
        return;
      }

      sendJson(
        res,
        404,
        { ok: false, error: `未知接口: ${method} ${pathname}` },
        session.sessionId
      );
    } catch (err) {
      sendJson(
        res,
        400,
        { ok: false, error: err instanceof Error ? err.message : String(err) },
        session.sessionId
      );
    }
  });

  return { server, store };
}

const isDirectMain =
  process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isDirectMain) {
  const port = Number(process.env.PORT || 3020);
  const host = process.env.HOST || "0.0.0.0";
  const { server } = createSentinelServer();
  server.listen(port, host, () => {
    const l2 = getLayer2Config(process.env);
    console.log(
      `[MOSS-Sentinel 2027] Listening on http://127.0.0.1:${port} (Layer 1: 0-Token ${BUILTIN_RULES.length} rules | Layer 2: ${l2.enabled ? l2.model : "deterministic_fallback"})`
    );
  });
}
