# MOSS-Sentinel 2027 · 跨行业零幻觉商业决策与三源海马体双脑交互拓扑驾驶舱

> **公网在线体验（零密钥免登录）**：https://moss-sentinel-2027.onrender.com （桌面 / 手机自适应，免费实例休眠唤醒约需 30–50 秒，唤醒后扫单实测 `< 0.1ms`）

面向 **雾客松 2027（WAKEATHON）** 打造的独立可运行 Web 指挥台：**100% 零第三方依赖原生 Node.js ESM（`>=18`）**，采用「Layer 1 预编译 0-Token 确定性内核（`< 0.5ms`）+ Layer 2 脱敏 LLM 语义协作层」双层架构，内置 **17 条预置规则（外贸 10 + 重庆制造 7）× 7 份企业底线制度**，支持多评委按 `X-Session-Id` 并发隔离与一键重置。

---

## 一、快速启动与可选 Layer 2 接入

### 1. 无密钥冷启动（开箱即跑，Layer 2 自动走离线确定性兜底）
```bash
git clone https://github.com/iamtmac/moss-sentinel-2027.git
cd moss-sentinel-2027
npm start
# 默认监听 http://127.0.0.1:3020 （可通过 PORT=3025 npm start 覆盖端口）
```

### 2. 容器化公网一键部署（Docker / 云托管通用）
```bash
docker build -t moss-sentinel-2027 .
docker run -d --name moss-sentinel-2027 -p 3020:3020 moss-sentinel-2027
# 健康检查：curl http://127.0.0.1:3020/api/health
```

### 3. 可选启用 Layer 2 实时语义协作（本地 Ollama / DeepSeek / OpenAI-Compatible）
```bash
# 示例 A：接入本地 Ollama（免 API Key，完全离线）
LLM_API_BASE=http://127.0.0.1:11434/v1 LLM_MODEL=qwen2.5:7b npm start

# 示例 B：接入任意 OpenAI-Compatible 云端接口（外发前自动脱敏真实金额与对手企业名）
LLM_API_BASE=https://api.deepseek.com/v1 LLM_API_KEY=<YOUR_KEY> LLM_MODEL=deepseek-chat npm start
```

### 4. 运行全量自动化测试（22 项）
```bash
npm test
```

---

## 二、评委 3 分钟实操验收路线

### 第 1 分钟：同屏硬核对照与 Layer 2 脱敏协作（`01 同屏硬核对照`）
1. 默认打开 **西部陆海新通道 · €380K 欧洲出口家纺急单（7 大暗坑）**：
   - **左栏（公有云基线对照，`9.6s / 1,420 Tokens`）**：展示公有云常规审查的三大企业结构性盲区——不懂本厂无欧盟 EORI 与 AATCC 4 级工艺红线、无字符坐标锚定与审批状态机、须将完整报价外传云端；
   - **右栏（MOSS-Sentinel Layer 1 确定性内核）**：正则预编译缓存驱动，实测 `< 0.5ms / 0 Token` 全量锚定 7 处原文物理坐标，安全分亮红警 **`8 / 100`**。
2. 点击顶部绿色按钮 **「模拟买方让步回邮并核销（8 ➔ 92）」**，体验真实扣分模型下 **`8 ➔ 92` 红警翻绿**。
3. 在右下角 **「Layer 2 脱敏语义协作 · 谈判反制函」** 切换语气并点击「调用 Layer 2 生成」，观察零商业机密外泄的脱敏自检与清晰模式标识（未配密钥明确提示离线确定性兜底，配置 Ollama 或 Key 立即启用实时 LLM）。
4. 切换至 **重庆精密汽摩制造 · ¥260 万模具与急单排产协议（`8.2s / 1,180 Tokens` 基线 vs `< 0.5ms` 拦截 5 大暗坑）**，同样支持 `8 ➔ 92` 核销。

### 第 2 分钟：17 条跨行业规则热编排（`02 规则编排器`）
1. 浏览「跨境外贸合规包（10 条双语规则）」与「精密制造防漏损包（7 条红线，含 `MF_ANNUAL_PRICE_CUT` 无条件强制年降拦截）」。
2. 实时启停任意规则或拖动扣分滑块，切回对照台即时查看重算结果；在右侧表单现场新增自定义 0-Token 规则并热部署验证，最后可一键还原默认 17 条规则包。

### 第 3 分钟：三源海马体自由输入一句话实时碰撞与审批回滚（`03 三源海马体雷达`）
1. 在顶部 **「现场自由测验」** 输入框任意输入一句口语/群聊消息（如 `周工，MO-CQ-260W 这单客户要求交期提前 4 天还按原价不加急费` 或 `Bellini 这单想改 O/A 60 天免定金先装中欧班列走货`），点击 **「实时触发 2-hop 碰撞」**。
2. 观察双脑 SVG 瞬间拉起橙红脉冲电弧，下方弹出 **往来邮件 × 会议纪要 × 现场自由输入** 三源原话时间戳与 URI 铁证对比卡；输入无冲突正常消息则 Fail-Closed 静默放行、绝不误报。
3. 在右侧治理舱完成 **「提炼候选规则」 ➔ 「主管双人审批（第一签 / 第二签 / 一步双签或拒绝）」**，固化入右脑后点击 **「一键撤销回滚」** 验证热卸载与审计流水。

---

## 三、工程目录清单

```text
wakeathon-sentinel/
├── UPGRADE_SPEC.md                 # 架构契约、双层协作规范与 REST API 规格书
├── README.md                       # 快速启动、Layer 2 配置与评委 3 分钟实操手册
├── package.json                    # 零第三方依赖 ESM 工程配置
├── src/
│   ├── data/
│   │   ├── industry_catalog.mjs    # 17 条预置规则（外贸10+制造7）、7 份底线制度与双行业样本
│   │   └── hippocampus_seed.mjs    # 左脑 30 天情景、右脑永久铁律与预设冲突剧本
│   ├── engine/
│   │   ├── risk_engine.mjs         # Layer 1 预编译正则缓存（<0.5ms）0-Token 扫单与对照引擎
│   │   ├── llm_copilot.mjs         # Layer 2 脱敏语义协作层（Ollama / OpenAI-Compatible / 离线兜底）
│   │   └── hippocampus_engine.mjs  # ACT-R 衰减公式、2-hop 实体碰撞、自由输入测验与审批回滚引擎
│   ├── session_store.mjs           # 按 X-Session-Id 隔离的并发会话状态仓
│   └── server.mjs                  # 零依赖原生 Node.js HTTP 服务器（默认 PORT=3020）
├── public/
│   ├── index.html                  # 深黑精密工业指挥台单页应用
│   ├── style.css                   # 深炭黑/钢灰细线工业样式（适配 1920×1080 & 1440×900）
│   ├── radar_svg.js                # 双脑交互拓扑无裁切 SVG 渲染器
│   └── app.js                      # 三模块联动、Layer 2 协作与自由输入碰撞前端控制器
└── tests/
    ├── risk_engine.test.mjs        # 17 规则、8->92 核销、预编译 <0.5ms 基准与去稻草人对照单测
    ├── llm_copilot.test.mjs        # Layer 2 零泄露脱敏、实时调用契约与离线降级单测
    ├── hippocampus_engine.test.mjs # ACT-R、自由输入碰撞、Fail-Closed 放行与双签回滚单测
    └── server_api.test.mjs         # HTTP 全接口契约（含冷启动预热、copilot、evaluate-custom）与并发隔离测试
```

---

## 四、开源协议与参考合规披露

- **仓库边界与最小化开源原则**：本仓库为 **雾客松 2027（WAKEATHON）** 独立开源演示与原型底座，采用 **MIT License** 开源，仅包含跨行业 0-Token 规则内核、Layer 2 脱敏语义协作层、三源海马体交互引擎与多评委沙箱，不含任何私有业务网关、个人通信桥接或真实客户机密数据；
- **运行依赖声明**：后端与前端均 **100% 零第三方运行依赖**（纯原生 Node.js ESM `>=18` + 原生 HTML/CSS/SVG/JS）；
- **行业法规与标准参考**：欧盟 REACH PFHxA 限制令 `(EU) 2024/2462`、法国 PFAS 禁令 `Law No. 2025-188`、AATCC 灰色样卡色差标准、ICC UCP 600 跟单信用证惯例及精密压铸行业 T0/T1 试模与 CMM 三坐标验收通行实践；所有演示订单、企业主体与对话记录均为脱敏仿真教学样例。
