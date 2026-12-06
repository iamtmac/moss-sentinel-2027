# MOSS-Sentinel 2027 · 架构契约与升级规格书（UPGRADE_SPEC）

> **定位**：面向「雾客松 2027（WAKEATHON）」的跨行业零幻觉商业决策与三源海马体双脑交互拓扑驾驶舱  
> **架构分层**：Layer 1 预编译 0-Token 确定性规则核（`< 0.5ms`）+ Layer 2 脱敏语义协作层（兼容本地 Ollama / DeepSeek / OpenAI，无密钥自动优雅降级）  
> **技术栈**：100% 零第三方依赖原生 Node.js ESM（`>=18`）+ 深黑精密工业指挥台前端  
> **默认监听**：`PORT=3020`（支持环境变量覆盖），按 `X-Session-Id` 多评委并发会话隔离

---

## 一、全链路核心能力与口径统一

| 维度 | MOSS-Sentinel 2027 真实落地实现 |
| :--- | :--- |
| **跨行业双场景** | ① 西部陆海新通道 · €380K 欧洲出口家纺急单（7 大暗坑，安全分 `8 ➔ 92`）；② 重庆精密汽摩制造 · ¥260 万模具与急单排产协议（5 大暗坑，安全分 `8 ➔ 92`），顶栏一键切换视角 |
| **预置规则与底线制度** | **17 条预置规则（跨境外贸合规包 10 条 + 重庆精密制造防漏损包 7 条）× 7 份企业底线制度**，支持实时启停、权重调节（`1–40`）、现场表单新增自定义规则热部署与一键还原 |
| **Layer 1 + Layer 2 双层协作** | **Layer 1**：预编译正则缓存（`REGEX_CACHE`）实测 `< 0.5ms / 0 Token` 输出精确字符偏移高亮与企业制度编号；**Layer 2**：脱敏剥离金额与对手企业名后，经 `POST /api/copilot/draft` 调用本地 Ollama / OpenAI-Compatible 模型生成定制反制函（无密钥明确走 `deterministic_fallback` 离线兜底） |
| **去稻草人公有云基线对照** | 外贸单（`9.6s / 1,420 Tokens`）与重庆制造单（`8.2s / 1,180 Tokens`）独立基线，直击公有云大模型在企业实战中的三大结构性盲区：① 不懂本厂私有红线与历史旧账；② 无确定性字符坐标锚定与审批状态机；③ 核心报价与老客底价禁止外传公有云 |
| **三源海马体双脑冲突雷达** | 左脑近 30 天鲜活情景（ACT-R 遗忘亮度衰减 $B_i = \ln(\sum \max(t_j, 0.25)^{-0.5})$）× 右脑永久锁定铁律；支持预设剧本及**评委自由输入一句话**实时触发 2-hop 实体碰撞、拉起跨脑电弧、展示邮件/会议纪要/群聊三源时间戳与 URI 铁证，并走完「提炼候选规则 ➔ 主管双人审批固化入右脑 ➔ 一键撤销回滚」闭环 |

---

## 二、HTTP REST API 契约（按 `X-Session-Id` 会话隔离）

| 方法与路径 | 功能说明 | 核心返回字段 |
| :--- | :--- | :--- |
| `GET /api/health` | 健康探针与双层内核状态 | `{ ok, service, version, builtinRuleCount, layer2Configured, activeSessions }` |
| `GET /api/bootstrap` | 获取当前会话全量初始态 | `{ sessionId, industry, samples, rules, policies, initialCompare, hippocampus, layer2Status }` |
| `POST /api/session/industry` | 切换全局行业视角（`trade` / `manufacturing`） | `{ ok, industry, activeSampleId, compare }` |
| `POST /api/session/reset` | 一键重置当前演示会话（不影响其他评委） | `{ ok, sessionId, bootstrap }` |
| `POST /api/compare/analyze` | 同屏对照分析（支持预置样本或自由文本） | `{ sampleId, baselineLlm, sentinel, diffSummary }` |
| `POST /api/compare/resolve` | 模拟买方/甲方让步回邮并核销（`8 ➔ 92`） | `{ ok, sampleId, resolved, beforeScore, afterScore, sentinel }` |
| `POST /api/copilot/draft` | Layer 2 脱敏语义协作生成谈判反制函 | `{ ok, mode, model, notice, redactedPayload, draft, elapsedMs }` |
| `GET /api/rules` | 获取当前会话规则包列表 | `{ rules, summary }` |
| `PATCH /api/rules/:id` | 实时启停规则或调整扣分权重 | `{ ok, rule, summary }` |
| `POST /api/rules` | 现场表单新增自定义 0-Token 规则并热部署 | `{ ok, rule, rules, summary }` |
| `DELETE /api/rules/:id` | 删除自定义规则（内置 17 条规则可停用不可删） | `{ ok, deletedId, summary }` |
| `POST /api/rules/reset` | 一键还原默认 17 条跨行业规则包 | `{ ok, rules, summary }` |
| `GET /api/hippocampus/state` | 获取双脑节点（含实时 ACT-R 值）、冲突弧与审批队列 | `{ leftNodes, rightNodes, conflicts, proposals, auditLogs }` |
| `POST /api/hippocampus/inject` | 注入预设三源冲突剧本 | `{ ok, conflict, hippocampus }` |
| `POST /api/hippocampus/evaluate-custom` | 评委自由输入一句话实时触发 2-hop 碰撞 | `{ ok, detected, conflict, extractedSignals, hippocampus }` |
| `POST /api/hippocampus/propose` | 从冲突事件提炼候选 0-Token 规则 | `{ ok, proposal, hippocampus }` |
| `POST /api/hippocampus/proposals/:id/approve` | 主管双人审批（`first` / `second` / `dual` / `reject`） | `{ ok, proposal, promotedRule, hippocampus }` |
| `POST /api/hippocampus/rollback/:ruleId` | 一键撤销回滚已固化右脑规则并热卸载 | `{ ok, rolledBackRuleId, hippocampus }` |
