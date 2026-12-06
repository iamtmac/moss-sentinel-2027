/**
 * MOSS-Sentinel 2027 前端工业指挥台交互控制器
 * - 按独立 sessionId 隔离（保存在 sessionStorage，每个浏览器标签页独立演练）
 * - 三大主模块：同屏硬核对照台 / 跨行业规则编排器 / 三源海马体双脑冲突雷达
 */

import { renderDualBrainSvg } from "./radar_svg.js";

function initSessionId() {
  const key = "moss_sentinel_2027_sid";
  let sid = sessionStorage.getItem(key);
  if (!sid) {
    sid = `wk-${Date.now().toString(36).slice(-5)}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    sessionStorage.setItem(key, sid);
  }
  return sid;
}

const SESSION_ID = initSessionId();

const state = {
  activeTab: "compare",
  industry: "trade",
  activeSampleId: "trade-eu-380k",
  resolvedSamples: {},
  samples: [],
  rules: [],
  rulesSummary: { total: 17, enabledCount: 17, tradeCount: 10, mfgCount: 7, customCount: 0 },
  ruleFilter: "all",
  compareResult: null,
  editorMode: false,
  customDraftText: "",
  hippocampus: null,
};

let toastTimer = null;

function showToast(msg, isError = false) {
  const bar = document.getElementById("toastBar");
  if (!bar) return;
  bar.textContent = msg;
  bar.classList.toggle("is-error", isError);
  bar.classList.remove("is-hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    bar.classList.add("is-hidden");
  }, 3200);
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function apiRequest(path, options = {}) {
  const headers = {
    "X-Session-Id": SESSION_ID,
    ...(options.headers || {}),
  };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(path, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data;
}

/* ==================== 全局导航与状态同步 ==================== */

function switchTab(tabName) {
  state.activeTab = tabName;
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
  document.querySelectorAll(".view-pane").forEach((pane) => {
    pane.classList.toggle("is-active", pane.id === `view-${tabName}`);
  });
}

function syncHeaderBadges() {
  const chip = document.getElementById("sessionChip");
  if (chip) chip.textContent = `SES:${SESSION_ID.slice(-6).toUpperCase()}`;

  const navRulesBadge = document.getElementById("navRulesBadge");
  if (navRulesBadge) navRulesBadge.textContent = String(state.rules.length);

  const conflictCount = state.hippocampus?.conflicts?.length || 0;
  const navConflictBadge = document.getElementById("navConflictBadge");
  if (navConflictBadge) {
    navConflictBadge.textContent = String(conflictCount);
    navConflictBadge.classList.toggle("is-hidden", conflictCount === 0);
  }

  document.querySelectorAll(".ind-btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.industry === state.industry);
  });
}

/* ==================== TAB 1 · 同屏硬核对照台渲染 ==================== */

function renderSamplePills() {
  const wrap = document.getElementById("samplePills");
  if (!wrap) return;
  wrap.innerHTML = state.samples
    .map((s) => {
      const active = s.id === state.activeSampleId;
      const isResolved = Boolean(state.resolvedSamples[s.id]);
      const tag = s.industry === "trade" ? "外贸 · 7暗坑" : "重庆制造 · 5暗坑";
      return `
        <button type="button" class="pill-btn ${active ? "is-active" : ""}" data-sample-id="${escapeHtml(s.id)}">
          <span>${escapeHtml(s.badge)}</span>
          <span class="mono ${isResolved ? "text-safe" : "text-warn"}">${isResolved ? "已核销 92" : tag}</span>
        </button>
      `;
    })
    .join("");
}

function renderHighlightedDocument(text, spans) {
  if (!spans || spans.length === 0) {
    return escapeHtml(text);
  }
  const chunks = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start > cursor) {
      chunks.push(escapeHtml(text.slice(cursor, span.start)));
    }
    const piece = text.slice(span.start, span.end);
    chunks.push(
      `<mark class="hl-mark sev-${escapeHtml(span.severity)}" data-rule-id="${escapeHtml(span.ruleId)}" title="${escapeHtml(span.ruleName)}">${escapeHtml(piece)}</mark>`
    );
    cursor = span.end;
  }
  if (cursor < text.length) {
    chunks.push(escapeHtml(text.slice(cursor)));
  }
  return chunks.join("");
}

function renderCompareView() {
  renderSamplePills();
  const res = state.compareResult;
  if (!res) return;

  const { baselineLlm, sentinel, sampleMeta, diffSummary, resolved, textScanned } = res;

  // 顶条核销按钮文案与状态
  const btnResolve = document.getElementById("btnResolveSample");
  if (btnResolve) {
    const partyLabel = res.industry === "manufacturing" ? "甲方" : "买方";
    if (resolved) {
      btnResolve.textContent = `已核销（8 ➔ ${sentinel.score}）· 还原初始毒单`;
      btnResolve.classList.add("is-resolved");
    } else {
      btnResolve.textContent = `模拟${partyLabel}让步回邮并核销（${sentinel.score} ➔ 92）`;
      btnResolve.classList.remove("is-resolved");
    }
  }

  const topLlm = document.getElementById("topLlmBaselineChip");
  if (topLlm) {
    topLlm.textContent = `${baselineLlm.latencySec}s · ${baselineLlm.tokensUsed.toLocaleString("en-US")} Tok`;
  }

  const topLatency = document.getElementById("topSentinelLatency");
  if (topLatency) topLatency.textContent = `${sentinel.elapsedMs.toFixed(2)}ms · 0 Tok`;

  // 左栏：公有云大模型基线
  document.getElementById("llmLatencyPill").textContent = `${baselineLlm.latencySec}s`;
  document.getElementById("llmTokensPill").textContent = `${baselineLlm.tokensUsed.toLocaleString("en-US")} Tokens`;
  document.getElementById("llmMissedPill").textContent = resolved
    ? "对照基线"
    : `厂内盲区 ${diffSummary.blindspotCount} 项`;

  document.getElementById("sampleMetaStrip").innerHTML = `
    <div class="meta-cell">
      <span class="meta-k">单据主体 / 交易对手</span>
      <span class="meta-v">${escapeHtml(sampleMeta.counterparty)}</span>
    </div>
    <div class="meta-cell">
      <span class="meta-k">订单标的 / 交易通道</span>
      <span class="meta-v mono">${escapeHtml(sampleMeta.dealValue)} · ${escapeHtml(sampleMeta.channel)}</span>
    </div>
  `;

  document.getElementById("llmRawOutput").textContent = baselineLlm.rawOutput;
  document.getElementById("llmVerdictBanner").textContent = baselineLlm.verdict;

  const blindspotList = document.getElementById("llmBlindspotList");
  if (blindspotList) {
    blindspotList.innerHTML = (baselineLlm.enterpriseBlindspots || [])
      .map((item) => `<li class="blindspot-item">${escapeHtml(item)}</li>`)
      .join("");
  }

  const missedTable = document.getElementById("llmMissedTable");
  if (baselineLlm.comparisonRows.length === 0) {
    missedTable.innerHTML = `<div class="empty-placeholder">当前文本在 Layer 1 0-Token 内核下 0 风险命中，全绿放行。</div>`;
  } else {
    missedTable.innerHTML = baselineLlm.comparisonRows
      .map((row) => {
        const isBlindspot = row.llmStatus === "BLINDSPOT";
        return `
          <div class="missed-row ${isBlindspot ? "is-missed" : "is-vague"}">
            <div>
              <div class="missed-name">${escapeHtml(row.name)}</div>
              <div class="missed-sub mono">物理坐标命中: "${escapeHtml(row.matchedText)}" · 制度 ${escapeHtml(row.policyCode)}</div>
            </div>
            <span class="${isBlindspot ? "badge-missed" : "badge-vague"} mono">
              ${isBlindspot ? "BLINDSPOT · 厂内盲区" : "泛泛提示 · 无坐标"}
            </span>
          </div>
        `;
      })
      .join("");
  }

  // 右栏：MOSS-Sentinel 0-Token 确定性内核
  document.getElementById("sentinelElapsedPill").textContent = `${sentinel.elapsedMs.toFixed(2)}ms`;

  const scoreHero = document.getElementById("scoreHeroCard");
  scoreHero.classList.remove("is-green", "is-amber");
  const sentinelDot = document.getElementById("sentinelDot");
  sentinelDot.className = "dot-indicator";

  const levelTag = document.getElementById("sentinelLevelTag");
  if (sentinel.level === "GREEN") {
    scoreHero.classList.add("is-green");
    sentinelDot.classList.add("is-safe");
    levelTag.textContent = "绿灯放行";
  } else if (sentinel.level === "AMBER") {
    scoreHero.classList.add("is-amber");
    sentinelDot.classList.add("is-warn");
    levelTag.textContent = "审慎复核";
  } else {
    sentinelDot.classList.add("is-danger");
    levelTag.textContent = "红警拦截";
  }

  document.getElementById("sentinelScoreVal").textContent = String(sentinel.score);
  document.getElementById("statHitCount").textContent = String(sentinel.hitCount);
  document.getElementById("statDeduction").textContent =
    sentinel.totalDeduction > 0 ? `-${sentinel.totalDeduction}` : "0";
  document.getElementById("statActiveRules").textContent = String(sentinel.activeRuleCount);
  document.getElementById("statSpeedup").textContent = diffSummary.speedupLabel;

  // 原文高亮与自由编辑器同步
  const hlBox = document.getElementById("docHighlightBox");
  hlBox.innerHTML = renderHighlightedDocument(textScanned, sentinel.highlightSpans);

  const editor = document.getElementById("docFreeEditor");
  if (!state.editorMode) {
    editor.value = textScanned;
  }

  // 命中条款列表
  const hitsList = document.getElementById("sentinelHitsList");
  if (sentinel.hits.length === 0) {
    hitsList.innerHTML = `<div class="empty-placeholder">0 条风控红线命中，当前合同文本符合全部企业底线制度。</div>`;
  } else {
    hitsList.innerHTML = sentinel.hits
      .map(
        (h) => `
          <div class="hit-card sev-${escapeHtml(h.severity)}" data-focus-rule="${escapeHtml(h.ruleId)}">
            <div class="hit-top">
              <div class="hit-title">${escapeHtml(h.name)}</div>
              <div class="hit-tags mono">
                <span class="hit-policy">${escapeHtml(h.policyCode)}</span>
                <span class="hit-weight">-${h.weight} 分</span>
              </div>
            </div>
            <div class="hit-quote">
              原文物理命中：<code class="mono text-warn">${escapeHtml(h.matchedText)}</code> · ${escapeHtml(h.why)}
            </div>
            <div class="hit-counter">${escapeHtml(h.counter)}</div>
          </div>
        `
      )
      .join("");
  }

  document.getElementById("counterDraftPre").textContent = sentinel.counterDraft;
}

/* ==================== TAB 2 · 规则可视化编排器渲染 ==================== */

function renderRulesView() {
  const s = state.rulesSummary;
  document.getElementById("cntAll").textContent = String(s.total);
  document.getElementById("cntTrade").textContent = String(s.tradeCount);
  document.getElementById("cntMfg").textContent = String(s.mfgCount);
  document.getElementById("cntCustom").textContent = String(s.customCount);
  document.getElementById("enabledRulesStat").textContent = `${s.enabledCount} / ${s.total}`;

  document.querySelectorAll("#ruleFilterPills .pill-btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.filter === state.ruleFilter);
  });

  const filtered = state.rules.filter((r) => {
    if (state.ruleFilter === "all") return true;
    if (state.ruleFilter === "custom") return !r.builtin;
    return r.industry === state.ruleFilter;
  });

  const container = document.getElementById("rulesCardsContainer");
  if (filtered.length === 0) {
    container.innerHTML = `<div class="empty-placeholder">当前筛选分组下暂无规则，可在右侧表单现场新增自定义 0-Token 规则。</div>`;
    return;
  }

  container.innerHTML = filtered
    .map((r) => {
      const indLabel = r.industry === "manufacturing" ? "重庆制造包" : "外贸合规包";
      const indCls = r.industry === "manufacturing" ? "is-mfg" : "is-trade";
      const originBadge =
        r.origin === "hippocampus_rsi"
          ? `<span class="r-badge is-evo">海马体固化</span>`
          : !r.builtin
            ? `<span class="r-badge is-evo">自定义热规则</span>`
            : "";

      return `
        <article class="rule-card ${r.enabled ? "" : "is-disabled"} ${!r.builtin ? "is-custom" : ""}" data-rule-card="${escapeHtml(r.id)}">
          <div class="rule-card-head">
            <div class="rule-badges mono">
              <span class="r-badge ${indCls}">${indLabel}</span>
              <span class="r-badge">${escapeHtml(r.id)}</span>
              <span class="r-badge">${escapeHtml(r.policyCode)}</span>
              ${originBadge}
            </div>
            <label class="toggle-switch" title="实时启用或停用该规则">
              <input type="checkbox" class="rule-toggle-input" data-rule-id="${escapeHtml(r.id)}" ${r.enabled ? "checked" : ""} />
              <span class="toggle-slider"></span>
            </label>
          </div>
          <div class="rule-name">${escapeHtml(r.name)}</div>
          <div class="rule-pattern mono">${escapeHtml(r.keywordsDisplay || r.pattern)}</div>
          <div class="rule-counter-text">${escapeHtml(r.counter)}</div>
          <div class="rule-card-foot">
            <div class="weight-control">
              <label>扣分权重</label>
              <input type="range" class="rule-weight-slider" min="1" max="40" value="${r.weight}" data-rule-id="${escapeHtml(r.id)}" />
              <span class="weight-val mono" data-weight-label="${escapeHtml(r.id)}">-${r.weight}</span>
            </div>
            ${
              !r.builtin
                ? `<button type="button" class="btn-del-rule" data-delete-rule="${escapeHtml(r.id)}">删除</button>`
                : ""
            }
          </div>
        </article>
      `;
    })
    .join("");
}

/* ==================== TAB 3 · 三源海马体双脑冲突雷达渲染 ==================== */

function renderRadarView() {
  const hip = state.hippocampus;
  if (!hip) return;

  // 1. 矢量双脑 SVG 拓扑
  const svgStage = document.getElementById("radarSvgStage");
  svgStage.innerHTML = renderDualBrainSvg(hip, state.industry);

  const activeConflict = hip.conflicts[0] || null;
  const radarDot = document.getElementById("radarStatusDot");
  radarDot.className = activeConflict ? "dot-indicator is-danger" : "dot-indicator is-safe";

  // 2. 三源原话铁证对比卡
  const evTag = document.getElementById("evidenceStatusTag");
  const evWrap = document.getElementById("evidenceCardsWrap");
  if (!activeConflict) {
    evTag.textContent = "三源监听待命 · 点击上方“注入冲突”触发 2-hop 实体碰撞";
    evWrap.innerHTML = `
      <div class="empty-placeholder">
        当前双脑海马体处于稳态监测：左脑按 ACT-R 公式随时间自然衰减，右脑 6 条企业铁律永久锁定。<br/>
        点击右上角「注入冲突」按钮，观察群聊突袭指令如何在 0-Token 下瞬间击穿邮件与会议纪要原话铁证！
      </div>
    `;
  } else {
    evTag.textContent = `已捕获冲突 · ${activeConflict.id} · 三源原话精确对齐`;
    evWrap.innerHTML = `
      <div class="evidence-grid-3">
        ${activeConflict.threeSources
          .map(
            (src) => `
              <div class="ev-card ch-${escapeHtml(src.channel)} ${src.isContradicting ? "is-contradicting" : ""}">
                <div class="ev-head">
                  <span class="ev-channel">${escapeHtml(src.channelLabel)}</span>
                  <span class="ev-time mono">${escapeHtml(src.timestamp)}</span>
                </div>
                <div class="ev-speaker">${escapeHtml(src.speaker)}</div>
                <div class="ev-uri mono">${escapeHtml(src.uri)}</div>
                <div class="ev-quote">${escapeHtml(src.quote)}</div>
                <div class="ev-stance">${escapeHtml(src.stance)}</div>
              </div>
            `
          )
          .join("")}
      </div>
    `;
  }

  // 3. 右侧治理审批舱：冲突摘要 + 提炼候选规则
  const govConflictBox = document.getElementById("govConflictBox");
  if (!activeConflict) {
    govConflictBox.className = "gov-section";
    govConflictBox.innerHTML = `
      <div class="gov-title">冲突碰撞与候选规则提炼</div>
      <div class="gov-desc">注入任一跨渠道冲突后，系统将执行 2-hop 实体碰撞并自动提取可固化的 0-Token 候选防线，所有新规则必须经主管双人审批方可写入右脑。</div>
    `;
  } else {
    const hasProposal = Boolean(activeConflict.proposalId);
    govConflictBox.className = "gov-section has-conflict";
    govConflictBox.innerHTML = `
      <div class="gov-title">${escapeHtml(activeConflict.badge)} · ${escapeHtml(activeConflict.title)}</div>
      <div class="gov-desc">${escapeHtml(activeConflict.contradictionSummary)}</div>
      <div class="gov-actions">
        <button type="button" class="btn-primary-sm" id="btnProposeRule" data-conflict-id="${escapeHtml(activeConflict.id)}" ${hasProposal ? "disabled" : ""}>
          ${hasProposal ? "已提炼候选规则（见下方审批队列）" : "提炼候选 0-Token 规则 ➔ 进入双人审批"}
        </button>
      </div>
    `;
  }

  // 4. 候选规则双人审批队列
  const propList = document.getElementById("govProposalList");
  document.getElementById("proposalCountTag").textContent = `${hip.proposals.length} 条`;

  if (hip.proposals.length === 0) {
    propList.innerHTML = `<div class="empty-placeholder">暂无待审批候选规则。</div>`;
  } else {
    const statusLabelMap = {
      DRAFT: "待双人审批",
      FIRST_SIGNED: "一签完成 · 待终批",
      COMMITTED: "已固化入右脑",
      REJECTED: "已拒绝丢弃",
      ROLLED_BACK: "已撤销回滚",
    };

    propList.innerHTML = hip.proposals
      .map((p) => {
        const canApprove = p.status === "DRAFT" || p.status === "FIRST_SIGNED";
        const firstText = p.approvals.first
          ? `已签：${p.approvals.first.reviewer}`
          : "待签：法务/风控主管";
        const secondText = p.approvals.second
          ? `已签：${p.approvals.second.reviewer}`
          : "待签：业务/厂长终批";

        return `
          <div class="prop-card st-${escapeHtml(p.status)}">
            <div class="prop-head">
              <strong class="hit-title">${escapeHtml(p.ruleDraft.name)}</strong>
              <span class="prop-status st-${escapeHtml(p.status)} mono">${statusLabelMap[p.status] || p.status}</span>
            </div>
            <div class="gov-desc mono">关键词：${escapeHtml(p.ruleDraft.keywords)} · 权重 -${p.ruleDraft.weight} 分</div>
            <div class="sign-slots">
              <div class="sign-slot ${p.approvals.first ? "is-signed" : ""}">${escapeHtml(firstText)}</div>
              <div class="sign-slot ${p.approvals.second ? "is-signed" : ""}">${escapeHtml(secondText)}</div>
            </div>
            ${
              canApprove
                ? `
                  <div class="gov-actions">
                    ${
                      p.status === "DRAFT"
                        ? `<button type="button" class="btn-ghost-sm" data-approve-id="${escapeHtml(p.id)}" data-stage="first">第一签复核</button>`
                        : `<button type="button" class="btn-primary-sm" data-approve-id="${escapeHtml(p.id)}" data-stage="second">第二签终批固化</button>`
                    }
                    <button type="button" class="btn-primary-sm" data-approve-id="${escapeHtml(p.id)}" data-stage="dual">双人通过并固化入右脑</button>
                    <button type="button" class="btn-rollback" data-reject-id="${escapeHtml(p.id)}">拒绝丢弃</button>
                  </div>
                `
                : ""
            }
          </div>
        `;
      })
      .join("");
  }

  // 5. 已固化右脑进化规则（支持一键撤销回滚）
  const evolvedNodes = hip.rightNodes.filter((n) => !n.builtin);
  document.getElementById("evolvedCountTag").textContent = `${evolvedNodes.length} 条`;
  const committedList = document.getElementById("govCommittedList");
  if (evolvedNodes.length === 0) {
    committedList.innerHTML = `<div class="empty-placeholder">审批通过的新铁律将永久固化于此，并同步热生效于对照台与规则编排器。</div>`;
  } else {
    committedList.innerHTML = evolvedNodes
      .map(
        (n) => `
          <div class="prop-card st-COMMITTED">
            <div class="prop-head">
              <div>
                <div class="hit-title">${escapeHtml(n.title)}</div>
                <div class="missed-sub mono">右脑节点 ${escapeHtml(n.id)} · 规则 ${escapeHtml(n.ruleId)}</div>
              </div>
              <button type="button" class="btn-rollback" data-rollback-rule="${escapeHtml(n.ruleId)}">一键撤销回滚</button>
            </div>
          </div>
        `
      )
      .join("");
  }

  // 6. 审计追踪流水
  const auditList = document.getElementById("govAuditList");
  auditList.innerHTML = (hip.auditLogs || [])
    .slice(0, 8)
    .map(
      (log) => `
        <div class="audit-item">
          <div class="audit-meta mono">
            <span>${escapeHtml(log.action)} · ${escapeHtml(log.actor)}</span>
            <span>${escapeHtml(log.timestamp)}</span>
          </div>
          <div class="audit-detail">${escapeHtml(log.detail)}</div>
        </div>
      `
    )
    .join("");
}

/* ==================== 数据拉取与全状态刷新 ==================== */

function applyBootstrapData(data) {
  state.industry = data.industry;
  state.activeSampleId = data.activeSampleId;
  state.resolvedSamples = data.resolvedSamples || {};
  state.samples = data.samples || [];
  state.rules = data.rules || [];
  state.rulesSummary = data.rulesSummary || state.rulesSummary;
  state.compareResult = data.initialCompare;
  state.hippocampus = data.hippocampus;
  state.editorMode = false;

  document.getElementById("docHighlightBox").classList.remove("is-hidden");
  document.getElementById("docEditorWrap").classList.add("is-hidden");
  document.getElementById("btnViewHighlight").classList.add("is-active");
  document.getElementById("btnViewEditor").classList.remove("is-active");

  syncHeaderBadges();
  renderCompareView();
  renderRulesView();
  renderRadarView();
}

async function refreshCompare(customText = null) {
  const payload = {
    sampleId: state.activeSampleId,
    resolved: Boolean(state.resolvedSamples[state.activeSampleId]),
  };
  if (typeof customText === "string" && customText.trim().length > 0) {
    payload.text = customText;
  }
  const result = await apiRequest("/api/compare/analyze", {
    method: "POST",
    body: payload,
  });
  state.compareResult = result;
  renderCompareView();
}

async function refreshRulesAndCompare() {
  const res = await apiRequest("/api/rules");
  state.rules = res.rules;
  state.rulesSummary = res.summary;
  syncHeaderBadges();
  renderRulesView();
  await refreshCompare(state.editorMode ? document.getElementById("docFreeEditor").value : null);
}

/* ==================== 事件绑定 ==================== */

function bindEvents() {
  // 顶栏 Tab 切换
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  // 右上角全局行业视角切换
  document.querySelectorAll(".ind-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        const industry = btn.dataset.industry;
        const data = await apiRequest("/api/session/industry", {
          method: "POST",
          body: { industry },
        });
        state.industry = data.industry;
        state.activeSampleId = data.activeSampleId;
        state.compareResult = data.compare;
        state.editorMode = false;
        document.getElementById("docHighlightBox").classList.remove("is-hidden");
        document.getElementById("docEditorWrap").classList.add("is-hidden");
        document.getElementById("btnViewHighlight").classList.add("is-active");
        document.getElementById("btnViewEditor").classList.remove("is-active");

        syncHeaderBadges();
        renderCompareView();
        renderRadarView();
        showToast(`已切换至「${industry === "manufacturing" ? "重庆制造" : "外贸出海"}」行业视角`);
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });

  // 一键重置当前演示会话
  document.getElementById("btnResetSession").addEventListener("click", async () => {
    try {
      const data = await apiRequest("/api/session/reset", { method: "POST" });
      applyBootstrapData(data.bootstrap);
      showToast("当前独立演示会话已彻底重置");
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // Tab 1 样本切换
  document.getElementById("samplePills").addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-sample-id]");
    if (!btn) return;
    try {
      const sampleId = btn.dataset.sampleId;
      const sample = state.samples.find((s) => s.id === sampleId);
      state.activeSampleId = sampleId;
      if (sample) state.industry = sample.industry;
      state.editorMode = false;
      document.getElementById("docHighlightBox").classList.remove("is-hidden");
      document.getElementById("docEditorWrap").classList.add("is-hidden");
      document.getElementById("btnViewHighlight").classList.add("is-active");
      document.getElementById("btnViewEditor").classList.remove("is-active");
      syncHeaderBadges();
      await refreshCompare();
      renderRadarView();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // Tab 1 爆点按钮：模拟买方/甲方让步回邮并核销（8 -> 92）
  document.getElementById("btnResolveSample").addEventListener("click", async () => {
    try {
      const currentlyResolved = Boolean(state.resolvedSamples[state.activeSampleId]);
      const nextResolved = !currentlyResolved;
      const data = await apiRequest("/api/compare/resolve", {
        method: "POST",
        body: { sampleId: state.activeSampleId, resolved: nextResolved },
      });
      state.resolvedSamples[state.activeSampleId] = nextResolved;
      state.compareResult = data;
      state.editorMode = false;
      document.getElementById("docHighlightBox").classList.remove("is-hidden");
      document.getElementById("docEditorWrap").classList.add("is-hidden");
      document.getElementById("btnViewHighlight").classList.add("is-active");
      document.getElementById("btnViewEditor").classList.remove("is-active");
      renderCompareView();
      showToast(
        nextResolved
          ? `核销成功：安全分由 ${data.beforeScore} 跃迁至 ${data.afterScore}，红警翻绿！`
          : `已还原至初始毒单状态（安全分 ${data.afterScore}）`
      );
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // Tab 1 高亮视图 vs 自由编辑扫描切换
  document.getElementById("btnViewHighlight").addEventListener("click", () => {
    state.editorMode = false;
    document.getElementById("docHighlightBox").classList.remove("is-hidden");
    document.getElementById("docEditorWrap").classList.add("is-hidden");
    document.getElementById("btnViewHighlight").classList.add("is-active");
    document.getElementById("btnViewEditor").classList.remove("is-active");
  });

  document.getElementById("btnViewEditor").addEventListener("click", () => {
    state.editorMode = true;
    document.getElementById("docHighlightBox").classList.add("is-hidden");
    document.getElementById("docEditorWrap").classList.remove("is-hidden");
    document.getElementById("btnViewHighlight").classList.remove("is-active");
    document.getElementById("btnViewEditor").classList.add("is-active");
  });

  document.getElementById("btnRunCustomScan").addEventListener("click", async () => {
    try {
      const text = document.getElementById("docFreeEditor").value;
      await refreshCompare(text);
      state.editorMode = false;
      document.getElementById("docHighlightBox").classList.remove("is-hidden");
      document.getElementById("docEditorWrap").classList.add("is-hidden");
      document.getElementById("btnViewHighlight").classList.add("is-active");
      document.getElementById("btnViewEditor").classList.remove("is-active");
      showToast("0-Token 自由文本重扫完成");
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // 点击命中暗坑卡联动定位高亮区间
  document.getElementById("sentinelHitsList").addEventListener("click", (e) => {
    const card = e.target.closest("[data-focus-rule]");
    if (!card) return;
    const ruleId = card.dataset.focusRule;
    const marks = document.querySelectorAll("#docHighlightBox .hl-mark");
    marks.forEach((m) => m.classList.remove("is-focused"));
    const target = document.querySelector(`#docHighlightBox .hl-mark[data-rule-id="${CSS.escape(ruleId)}"]`);
    if (target) {
      target.classList.add("is-focused");
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });

  // Layer 2 脱敏语义协作调用
  document.getElementById("btnRunLayer2Draft").addEventListener("click", async () => {
    const btn = document.getElementById("btnRunLayer2Draft");
    const badge = document.getElementById("layer2ModeBadge");
    const noticeBar = document.getElementById("layer2NoticeBar");
    const tone = document.getElementById("layer2ToneSelect").value;
    const prevText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "协作生成中...";
    try {
      const customText = state.editorMode ? document.getElementById("docFreeEditor").value : null;
      const res = await apiRequest("/api/copilot/draft", {
        method: "POST",
        body: { sampleId: state.activeSampleId, text: customText, tone },
      });
      document.getElementById("counterDraftPre").textContent = res.draft;
      const isLive = res.mode === "live_llm";
      badge.textContent = isLive ? `Layer 2 实时 LLM (${res.model})` : "离线确定性兜底";
      badge.className = `tele-pill mono ${isLive ? "is-safe" : "is-warn"}`;
      noticeBar.textContent = `${res.notice}（外发脱敏自检：${res.redactedPayload.sensitiveLeaked ? "拦截" : "金额与客户名 0 泄露"}）`;
      noticeBar.classList.toggle("is-live", isLive);
      showToast(isLive ? `Layer 2 实时语义协作完成（${res.model}）` : "当前为离线确定性兜底模式，已按企业底线生成反制函");
    } catch (err) {
      showToast(err.message, true);
    } finally {
      btn.disabled = false;
      btn.textContent = prevText;
    }
  });

  // 复制反制草稿
  document.getElementById("btnCopyDraft").addEventListener("click", async () => {
    const text = document.getElementById("counterDraftPre").textContent || "";
    try {
      await navigator.clipboard.writeText(text);
      showToast("反制条款草稿已复制到剪贴板");
    } catch {
      showToast("已选中草稿文本，可直接手动复制");
    }
  });

  // Tab 2 规则包筛选
  document.getElementById("ruleFilterPills").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    state.ruleFilter = btn.dataset.filter;
    renderRulesView();
  });

  // Tab 2 规则开关、滑块调权与删除自定义规则
  const rulesContainer = document.getElementById("rulesCardsContainer");
  rulesContainer.addEventListener("change", async (e) => {
    const toggle = e.target.closest(".rule-toggle-input");
    if (toggle) {
      try {
        const ruleId = toggle.dataset.ruleId;
        await apiRequest(`/api/rules/${encodeURIComponent(ruleId)}`, {
          method: "PATCH",
          body: { enabled: toggle.checked },
        });
        await refreshRulesAndCompare();
        showToast(`规则 ${ruleId} 已${toggle.checked ? "启用" : "停用"}，对照台已同步重算`);
      } catch (err) {
        showToast(err.message, true);
      }
      return;
    }

    const slider = e.target.closest(".rule-weight-slider");
    if (slider) {
      try {
        const ruleId = slider.dataset.ruleId;
        const weight = Number(slider.value);
        await apiRequest(`/api/rules/${encodeURIComponent(ruleId)}`, {
          method: "PATCH",
          body: { weight },
        });
        await refreshRulesAndCompare();
        showToast(`规则 ${ruleId} 扣分权重已调为 -${weight} 分，实时生效`);
      } catch (err) {
        showToast(err.message, true);
      }
    }
  });

  rulesContainer.addEventListener("input", (e) => {
    const slider = e.target.closest(".rule-weight-slider");
    if (!slider) return;
    const lbl = document.querySelector(`[data-weight-label="${CSS.escape(slider.dataset.ruleId)}"]`);
    if (lbl) lbl.textContent = `-${slider.value}`;
  });

  rulesContainer.addEventListener("click", async (e) => {
    const delBtn = e.target.closest("[data-delete-rule]");
    if (!delBtn) return;
    try {
      const ruleId = delBtn.dataset.deleteRule;
      await apiRequest(`/api/rules/${encodeURIComponent(ruleId)}`, {
        method: "DELETE",
      });
      const hip = await apiRequest("/api/hippocampus/state");
      state.hippocampus = hip;
      await refreshRulesAndCompare();
      renderRadarView();
      showToast(`已删除自定义规则 ${ruleId}`);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // Tab 2 现场表单新增自定义规则
  document.getElementById("customRuleForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    try {
      const res = await apiRequest("/api/rules", {
        method: "POST",
        body: {
          name: fd.get("name"),
          industry: fd.get("industry"),
          severity: fd.get("severity"),
          keywords: fd.get("keywords"),
          weight: Number(fd.get("weight")),
          policyCode: fd.get("policyCode"),
          counter: fd.get("counter"),
        },
      });
      state.rules = res.rules;
      state.rulesSummary = res.summary;
      syncHeaderBadges();
      renderRulesView();
      await refreshCompare();

      // 把第一个关键词自动填入即时试跑框，方便评委一秒验证
      const firstKw = String(fd.get("keywords") || "").split(/[,，;\n]+/)[0].trim();
      if (firstKw) {
        document.getElementById("quickTestInput").value = `客户补充协议提出：${firstKw}，请工厂今日签回确认。`;
      }
      form.reset();
      document.getElementById("fRuleWeight").value = "18";
      document.getElementById("fRulePolicy").value = "CUSTOM-POL-01";
      showToast(`新规则 ${res.rule.id} 已热部署至 0-Token 内核，立即生效`);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // Tab 2 一键还原默认规则包
  document.getElementById("btnResetRules").addEventListener("click", async () => {
    try {
      const res = await apiRequest("/api/rules/reset", { method: "POST" });
      state.rules = res.rules;
      state.rulesSummary = res.summary;
      state.hippocampus = await apiRequest("/api/hippocampus/state");
      syncHeaderBadges();
      renderRulesView();
      renderRadarView();
      await refreshCompare();
      showToast("已一键还原默认 17 条跨行业风控规则包");
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // Tab 2 即时沙盒试跑 + 带入对照台验证
  document.getElementById("btnQuickTestRule").addEventListener("click", async () => {
    const text = document.getElementById("quickTestInput").value.trim();
    if (!text) {
      showToast("请先输入一段待测条款文本", true);
      return;
    }
    try {
      const res = await apiRequest("/api/compare/analyze", {
        method: "POST",
        body: { sampleId: state.activeSampleId, text },
      });
      const tag = document.getElementById("quickTestResultTag");
      const out = document.getElementById("quickTestOutput");
      tag.textContent = `${res.sentinel.elapsedMs.toFixed(2)}ms · 安全分 ${res.sentinel.score}`;
      if (res.sentinel.hits.length === 0) {
        out.textContent = "0-Token 扫描完成：未命中任何启用规则（100 分放行）。";
      } else {
        out.innerHTML = res.sentinel.hits
          .map(
            (h) =>
              `<div><strong class="text-danger">[${escapeHtml(h.ruleId)} -${h.weight}分]</strong> ${escapeHtml(h.name)} — 命中 <code class="mono text-warn">${escapeHtml(h.matchedText)}</code></div>`
          )
          .join("");
      }
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById("btnJumpToCompare").addEventListener("click", async () => {
    const text = document.getElementById("quickTestInput").value.trim();
    switchTab("compare");
    if (text) {
      await refreshCompare(text);
      showToast("已将验证文本带入同屏对照台并完成 0-Token 重扫");
    }
  });

  // Tab 3 注入三源冲突事件
  async function handleInjectConflict(scenarioId) {
    try {
      const res = await apiRequest("/api/hippocampus/inject", {
        method: "POST",
        body: { scenarioId },
      });
      state.hippocampus = res.hippocampus;
      syncHeaderBadges();
      renderRadarView();
      showToast(
        res.alreadyInjected
          ? "该三源冲突事件已在雷达激活中"
          : `2-hop 实体碰撞命中！已拉起三源原话铁证电弧`
      );
    } catch (err) {
      showToast(err.message, true);
    }
  }

  document.getElementById("btnInjectMfgConflict").addEventListener("click", () => {
    handleInjectConflict("cq-rush-price-conflict");
  });
  document.getElementById("btnInjectTradeConflict").addEventListener("click", () => {
    handleInjectConflict("trade-oa-voice-conflict");
  });

  // Tab 3 评委自由输入一句话实时触发 2-hop 碰撞
  document.querySelectorAll("[data-preset-msg]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById("customConflictInput").value = btn.dataset.presetMsg || "";
    });
  });

  document.getElementById("customConflictForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("customConflictInput");
    const messageText = input.value.trim();
    if (!messageText) {
      showToast("请先输入一句群聊或邮件内容，或点击右侧快捷填入示例", true);
      return;
    }
    try {
      const res = await apiRequest("/api/hippocampus/evaluate-custom", {
        method: "POST",
        body: { messageText, industry: state.industry },
      });
      state.hippocampus = res.hippocampus;
      syncHeaderBadges();
      renderRadarView();
      if (res.detected) {
        showToast(`实时 2-hop 碰撞命中：${res.conflict.title}，已拉起双脑电弧与三源铁证！`);
      } else {
        showToast(res.message);
      }
    } catch (err) {
      showToast(err.message, true);
    }
  });

  // Tab 3 右侧治理审批舱事件委托（提炼 / 第一签 / 第二签 / 双人通过 / 拒绝 / 一键撤销回滚）
  const govCol = document.querySelector(".radar-governance-col");
  govCol.addEventListener("click", async (e) => {
    const proposeBtn = e.target.closest("#btnProposeRule");
    if (proposeBtn) {
      try {
        const res = await apiRequest("/api/hippocampus/propose", {
          method: "POST",
          body: { conflictId: proposeBtn.dataset.conflictId },
        });
        state.hippocampus = res.hippocampus;
        renderRadarView();
        showToast("已提炼候选 0-Token 规则，请进行主管双人审批");
      } catch (err) {
        showToast(err.message, true);
      }
      return;
    }

    const approveBtn = e.target.closest("[data-approve-id]");
    if (approveBtn) {
      try {
        const id = approveBtn.dataset.approveId;
        const stage = approveBtn.dataset.stage;
        const res = await apiRequest(`/api/hippocampus/proposals/${encodeURIComponent(id)}/approve`, {
          method: "POST",
          body: { stage },
        });
        state.hippocampus = res.hippocampus;
        if (res.promotedRule) {
          await refreshRulesAndCompare();
          showToast(`双人审批通过！规则 ${res.promotedRule.id} 已固化入右脑并热生效`);
        } else {
          showToast("已完成第一签复核，请进行第二签终批固化");
        }
        syncHeaderBadges();
        renderRadarView();
      } catch (err) {
        showToast(err.message, true);
      }
      return;
    }

    const rejectBtn = e.target.closest("[data-reject-id]");
    if (rejectBtn) {
      try {
        const id = rejectBtn.dataset.rejectId;
        const res = await apiRequest(`/api/hippocampus/proposals/${encodeURIComponent(id)}/approve`, {
          method: "POST",
          body: { decision: "reject" },
        });
        state.hippocampus = res.hippocampus;
        renderRadarView();
        showToast("已拒绝并丢弃该候选规则，右脑铁律未受影响");
      } catch (err) {
        showToast(err.message, true);
      }
      return;
    }

    const rollbackBtn = e.target.closest("[data-rollback-rule]");
    if (rollbackBtn) {
      try {
        const ruleId = rollbackBtn.dataset.rollbackRule;
        const res = await apiRequest(`/api/hippocampus/rollback/${encodeURIComponent(ruleId)}`, {
          method: "POST",
        });
        state.hippocampus = res.hippocampus;
        await refreshRulesAndCompare();
        renderRadarView();
        showToast(`已撤销回滚右脑规则 ${ruleId}，并从 0-Token 引擎热卸载`);
      } catch (err) {
        showToast(err.message, true);
      }
    }
  });
}

/* ==================== 启动引导 ==================== */

async function bootstrap() {
  bindEvents();
  try {
    const data = await apiRequest("/api/bootstrap");
    applyBootstrapData(data);
  } catch (err) {
    showToast(`初始化失败：${err.message}`, true);
  }
}

bootstrap();
