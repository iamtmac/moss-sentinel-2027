/**
 * 三源海马体双脑冲突雷达精密矢量 SVG 渲染器
 * - 严格使用 viewBox="0 0 920 430" 与 preserveAspectRatio="xMidYMid meet"
 * - 固定非重叠双列轨道坐标 + 人工精炼短标签，杜绝裁切、叠字与粗暴截断
 * - 左脑节点透明度与活性条严格映射真实 ACT-R 激活值；右脑铁律永久锁定（100% 不衰减）
 */

function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const CHANNEL_STYLE = {
  email: { color: "#4E9AF1", label: "邮件" },
  chat: { color: "#E8A23C", label: "群聊" },
  meeting: { color: "#24B49D", label: "纪要" },
};

// 左脑 8 槽位精密坐标（两列 × 4 行，x 范围 26..398，卡片宽 176 高 58）
const LEFT_SLOTS = [
  { x: 26, y: 74 },
  { x: 214, y: 74 },
  { x: 26, y: 152 },
  { x: 214, y: 152 },
  { x: 26, y: 230 },
  { x: 214, y: 230 },
  { x: 26, y: 308 },
  { x: 214, y: 308 },
];

// 右脑 8 槽位精密坐标（两列 × 4 行，x 范围 522..894，卡片宽 176 高 58）
const RIGHT_SLOTS = [
  { x: 522, y: 74 },
  { x: 710, y: 74 },
  { x: 522, y: 152 },
  { x: 710, y: 152 },
  { x: 522, y: 230 },
  { x: 710, y: 230 },
  { x: 522, y: 308 },
  { x: 710, y: 308 },
];

const CARD_W = 176;
const CARD_H = 58;

export function renderDualBrainSvg(hippocampus, activeIndustry = "trade") {
  const leftNodes = (hippocampus?.leftNodes || []).slice(0, LEFT_SLOTS.length);
  const rightNodes = (hippocampus?.rightNodes || []).slice(0, RIGHT_SLOTS.length);
  const activeConflict = (hippocampus?.conflicts || [])[0] || null;

  const coordMap = new Map();

  leftNodes.forEach((node, idx) => {
    const slot = LEFT_SLOTS[idx];
    coordMap.set(node.id, {
      x: slot.x,
      y: slot.y,
      cx: slot.x + CARD_W / 2,
      cy: slot.y + CARD_H / 2,
      rightEdgeX: slot.x + CARD_W,
      side: "left",
    });
  });

  rightNodes.forEach((node, idx) => {
    const slot = RIGHT_SLOTS[idx];
    coordMap.set(node.id, {
      x: slot.x,
      y: slot.y,
      cx: slot.x + CARD_W / 2,
      cy: slot.y + CARD_H / 2,
      leftEdgeX: slot.x,
      side: "right",
    });
  });

  // 高亮参与当前冲突碰撞的节点集合
  const highlightedIds = new Set();
  if (activeConflict) {
    highlightedIds.add(activeConflict.incomingNodeId);
    for (const arc of activeConflict.arcs || []) {
      highlightedIds.add(arc.fromId);
      highlightedIds.add(arc.toId);
    }
  }

  // 1. 静态基准弱连线（当尚无冲突时展示结构性弱关联）
  const baseLinksSvg = [];
  if (!activeConflict) {
    const samplePairs = [
      ["L-CQ-MAIL-01", "R-MF-01"],
      ["L-CQ-MEET-02", "R-MF-01"],
      ["L-TR-MAIL-04", "R-TR-01"],
      ["L-TR-MEET-05", "R-TR-01"],
    ];
    for (const [fromId, toId] of samplePairs) {
      const a = coordMap.get(fromId);
      const b = coordMap.get(toId);
      if (!a || !b) continue;
      const d = `M ${a.rightEdgeX} ${a.cy} C 446 ${a.cy}, 474 ${b.cy}, ${b.leftEdgeX} ${b.cy}`;
      baseLinksSvg.push(
        `<path d="${d}" fill="none" stroke="#223245" stroke-width="1.2" stroke-dasharray="3 4" opacity="0.7" />`
      );
    }
  }

  // 2. 动态 2-hop 橙红冲突电弧脉冲
  const conflictArcsSvg = [];
  let centerBadgeLabel = "2-HOP 实体匹配待命";
  let centerBadgeActive = false;

  if (activeConflict && Array.isArray(activeConflict.arcs)) {
    centerBadgeActive = true;
    activeConflict.arcs.forEach((arc, idx) => {
      const a = coordMap.get(arc.fromId);
      const b = coordMap.get(arc.toId);
      if (!a || !b) return;

      if (arc.kind === "violation") {
        centerBadgeLabel = `冲突实体: ${arc.sharedEntity}`;
      }

      const isCrossBrain = a.side !== b.side;
      const strokeColor =
        arc.kind === "violation"
          ? "#E05252"
          : arc.kind === "evidence"
            ? "#E8A23C"
            : "#24B49D";

      let pathD;
      if (isCrossBrain) {
        const startX = a.side === "left" ? a.rightEdgeX : a.leftEdgeX;
        const endX = b.side === "right" ? b.leftEdgeX : b.rightEdgeX;
        const ctrlOffset = 58 + idx * 14;
        pathD = `M ${startX} ${a.cy} C ${startX + ctrlOffset} ${a.cy}, ${endX - ctrlOffset} ${b.cy}, ${endX} ${b.cy}`;
      } else {
        // 同侧左脑 1-hop 证据碰撞弧线
        const midX = Math.max(a.cx, b.cx) + 22;
        pathD = `M ${a.cx} ${a.cy} Q ${midX} ${(a.cy + b.cy) / 2}, ${b.cx} ${b.cy}`;
      }

      // 底层实体线 + 上层流动脉冲电弧
      conflictArcsSvg.push(
        `<path d="${pathD}" fill="none" stroke="${strokeColor}" stroke-width="${arc.kind === "violation" ? 3 : 2}" opacity="0.28" />`,
        `<path d="${pathD}" fill="none" stroke="${strokeColor}" stroke-width="${arc.kind === "violation" ? 2.2 : 1.6}" class="arc-pulse-line" />`
      );
    });
  }

  // 3. 左脑情景节点卡片
  const leftCardsSvg = leftNodes
    .map((node) => {
      const pos = coordMap.get(node.id);
      const ch = CHANNEL_STYLE[node.channel] || CHANNEL_STYLE.chat;
      const isTrigger = Boolean(node.isConflictTrigger);
      const isHit = highlightedIds.has(node.id);
      const isIndustryMatch = node.industry === activeIndustry;

      // ACT-R 亮度映射：确保低活性旧记忆视觉上明显暗淡，同时仍保持清晰可读
      const cardOpacity = isTrigger || isHit
        ? 1
        : Math.max(0.46, Math.min(0.96, 0.34 + (node.vitality || 0.5) * 0.66));

      const borderColor = isTrigger
        ? "#E05252"
        : isHit
          ? "#E8A23C"
          : isIndustryMatch
            ? "#344A63"
            : "#223041";

      const fillBg = isTrigger ? "#241418" : "#131C26";
      const barWidth = Math.round((CARD_W - 20) * Math.max(0.15, Math.min(1, node.vitality || 0.5)));
      const ageLabel = node.daysAgo === 0 ? "突发实时" : `${node.daysAgo}天前`;

      return `
        <g opacity="${cardOpacity.toFixed(2)}">
          <rect x="${pos.x}" y="${pos.y}" width="${CARD_W}" height="${CARD_H}" rx="4"
                fill="${fillBg}" stroke="${borderColor}" stroke-width="${isTrigger || isHit ? 1.6 : 1}" />
          <circle cx="${pos.x + 12}" cy="${pos.y + 16}" r="3.6" fill="${isTrigger ? "#E05252" : ch.color}" />
          <text x="${pos.x + 21}" y="${pos.y + 19}" fill="#95A7BC" font-size="10" font-family="JetBrains Mono, monospace">${escapeXml(ch.label)} · ${escapeXml(ageLabel)}</text>
          <text x="${pos.x + CARD_W - 8}" y="${pos.y + 19}" text-anchor="end" fill="${isTrigger ? "#F48F8F" : "#6B7E94"}" font-size="9.5" font-family="JetBrains Mono, monospace">B=${Number(node.activation || 0).toFixed(2)}</text>
          <text x="${pos.x + 10}" y="${pos.y + 38}" fill="#E6EDF3" font-size="11.5" font-weight="600">${escapeXml(node.shortLabel)}</text>
          <rect x="${pos.x + 10}" y="${pos.y + 47}" width="${CARD_W - 20}" height="3.5" rx="1.5" fill="#1D2A38" />
          <rect x="${pos.x + 10}" y="${pos.y + 47}" width="${barWidth}" height="3.5" rx="1.5" fill="${isTrigger ? "#E05252" : ch.color}" />
        </g>
      `;
    })
    .join("");

  // 4. 右脑固化铁律节点卡片（永久锁定，opacity 恒定 1）
  const rightCardsSvg = rightNodes
    .map((node) => {
      const pos = coordMap.get(node.id);
      const isHit = highlightedIds.has(node.id);
      const isEvolved = Boolean(node.evolved);
      const isIndustryMatch = node.industry === activeIndustry;

      const borderColor = isHit
        ? "#E05252"
        : isEvolved
          ? "#24B49D"
          : isIndustryMatch
            ? "#355366"
            : "#253445";

      const fillBg = isEvolved ? "#102523" : isHit ? "#221619" : "#121C27";
      const tagText = isEvolved ? "审批固化 · 新" : node.policyCode;
      const tagColor = isEvolved ? "#24B49D" : isHit ? "#F48F8F" : "#8FA5BC";

      return `
        <g>
          <rect x="${pos.x}" y="${pos.y}" width="${CARD_W}" height="${CARD_H}" rx="4"
                fill="${fillBg}" stroke="${borderColor}" stroke-width="${isHit || isEvolved ? 1.6 : 1}" />
          <rect x="${pos.x + 10}" y="${pos.y + 10}" width="7" height="7" rx="1.2" fill="${isEvolved ? "#24B49D" : "#E6EDF3"}" />
          <text x="${pos.x + 22}" y="${pos.y + 17}" fill="${tagColor}" font-size="10" font-family="JetBrains Mono, monospace">${escapeXml(tagText)}</text>
          <text x="${pos.x + CARD_W - 8}" y="${pos.y + 17}" text-anchor="end" fill="#24B49D" font-size="9.5" font-family="JetBrains Mono, monospace">LOCKED</text>
          <text x="${pos.x + 10}" y="${pos.y + 38}" fill="#E6EDF3" font-size="11.5" font-weight="600">${escapeXml(node.shortLabel)}</text>
          <rect x="${pos.x + 10}" y="${pos.y + 47}" width="${CARD_W - 20}" height="3.5" rx="1.5" fill="${isEvolved ? "#24B49D" : "#30485F"}" />
        </g>
      `;
    })
    .join("");

  return `
    <svg viewBox="0 0 920 420" preserveAspectRatio="xMidYMid meet" role="img" aria-label="三源海马体双脑冲突拓扑图">
      <defs>
        <pattern id="gridMinor" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#151E2A" stroke-width="0.8" />
        </pattern>
      </defs>

      <!-- 背景精密坐标栅格 -->
      <rect x="0" y="0" width="920" height="420" fill="#0C1118" />
      <rect x="0" y="0" width="920" height="420" fill="url(#gridMinor)" />

      <!-- 左脑区域框 -->
      <rect x="14" y="16" width="390" height="388" rx="6" fill="#0F1620" stroke="#223142" stroke-width="1" />
      <text x="28" y="39" fill="#E6EDF3" font-size="12.5" font-weight="700">左脑 · 近 30 天鲜活情景（ACT-R 衰减）</text>
      <text x="28" y="56" fill="#6B7E94" font-size="10.5" font-family="JetBrains Mono, monospace">邮件 × 群聊 × 会议纪要 · 亮度随时间衰减</text>

      <!-- 右脑区域框 -->
      <rect x="510" y="16" width="396" height="388" rx="6" fill="#0F1720" stroke="#243848" stroke-width="1" />
      <text x="524" y="39" fill="#24B49D" font-size="12.5" font-weight="700">右脑 · 长期固化企业铁律（0-Token 永久锁定）</text>
      <text x="524" y="56" fill="#6B7E94" font-size="10.5" font-family="JetBrains Mono, monospace">双人审批晋升 · 支持一键撤销回滚</text>

      <!-- 中轴 2-hop 碰撞检测通道 -->
      <line x1="457" y1="24" x2="457" y2="396" stroke="${centerBadgeActive ? "#E05252" : "#223142"}" stroke-width="1.2" stroke-dasharray="4 4" />

      <!-- 连线与电弧层 -->
      <g>${baseLinksSvg.join("")}</g>
      <g>${conflictArcsSvg.join("")}</g>

      <!-- 中轴状态胶囊（位于顶部净空，绝不遮挡节点） -->
      <rect x="372" y="376" width="170" height="24" rx="4"
            fill="${centerBadgeActive ? "#2A1519" : "#121A24"}"
            stroke="${centerBadgeActive ? "#E05252" : "#32465C"}" stroke-width="1.2" />
      <text x="457" y="392" text-anchor="middle"
            fill="${centerBadgeActive ? "#F8B4B4" : "#95A7BC"}"
            font-size="10.5" font-weight="600" font-family="JetBrains Mono, monospace">${escapeXml(centerBadgeLabel)}</text>

      <!-- 节点卡片层 -->
      <g>${leftCardsSvg}</g>
      <g>${rightCardsSvg}</g>
    </svg>
  `;
}
