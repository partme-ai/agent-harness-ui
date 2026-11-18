# RFC · Office Visual Language：BOSS 风格空间工作台与 Agent Display 主题整合

**日期**：2026-11-18
**状态**：已做源码级视觉提炼与实际浏览器观察；**本文是设计实施规范，不代表界面已按此完成改造**。
**目标宿主**：`agent-hernes-ui`（GitHub `partme-ai/agent-harness-ui`），Desktop 首选 1350 × 768。
**视觉基准**：用户初次提供的「赛博老爸 BOSS 工作台」抖音截图，及 BOSS 官方 `docs/01-office.jpg`。
**另一个同作者参照**：`agent-display/index.html#hq`（Agent HQ 智能总部，2026-10-28 v10.0）。

## 0. 先界定设计目标和授权边界

用户需要的是**一间有空间关系、可拖拽布置、可运行真实 Agent 的办公室**，不是由几个部门卡片组成的 Dashboard。

- BOSS Workstation 的自定义非商业 LICENSE 允许其所声明的个人使用及老板经营本人公司场景，但不允许未经书面授权的付费产品/SaaS/交付直接集成。本文仅归纳观察到的风格规律、布局参数与交互原则，不复制其 HTML/CSS/JavaScript、独有角色美术、截图或原创场景资产进商用源码。
- 同作者 `agent-display` 从 v5 起采用 PolyForm Noncommercial 1.0.0；十套主题均为演示模拟，不可直接当成真实 Agent 任务管理或商业可用组件。本项目只能做研究级参考，商业采用需作者授权。
- `wy51ai/floorplan-3d` 与 `faye25tom/floorplan-3d-ai` 为 MIT：使用**已复制且字节一致的原始编辑器**作为真实可编辑 2D/3D 空间功能基线，保留许可；以后在其上做最小变更与适配，不重写成熟编辑能力。
- 正式版不能使用 localStorage 作为业务事实源：本地 Rust + SQLite，协作 Rust + PostgreSQL，前端只访问统一 Repository API；暂时原版原样运行和 localStorage 仅用于兼容性研究基线，不能视为生产存储方案。

## 1. 你最初喜欢的到底是什么

**BOSS（明亮日常视图）**：左侧克制的垂直导航，中央占比最大的**连续办公室地形图**，右侧窄而精致的今日概览/人员画像，底部中央悬浮分段 Dock。中央总经理办公室是视觉锚点，部门房间围绕，有实体工位、不同形象的坐姿人物、显示器、白板、会议室、茶水间、服务器机柜、绿植和玻璃门窗。小号标签和进度条附着在**房间与工位**上，而不是遮成一堵卡片墙。

**Agent Display · HQ（3D 监控变体）**：同作者的 HQ 原版浏览器实测为斜俯视三维总部沙盘：四周八个部门，中央 Chief 房间；左侧汇总，公司进度/令牌，右侧事件动态，底部压缩部门与项目进度。它是原生 WebGL，不是 Three.js，且事件是模拟数据。我们可以用已经引入的 Three.js（来自 floorplan-3d）自主实现同类**视觉组织策略**，不直接移植该非商业 WebGL 源码。

### 与当前 Partme 版本的差距（根据本地 `OfficeMapView.jsx` 与浏览器截图）

| 当前 | 目标 | 必须改变 |
| --- | --- | --- |
| `.om-rooms` 把 DepartmentRoom 作为 CSS Grid 卡片 | 一个整体的建筑平面/有公共走廊的空间 | 使用场景几何层统一绘制房间、墙、门窗、公共区域 |
| 座位主要是简化小电脑+圆形字母 | 有座姿、桌面、电脑、人体姿态、植物、标签的缩微世界 | 原创 2D/2.5D 角色组件、资产/状态动画系统 |
| 指挥区是与部门同级的静态卡片 | 一眼识别的中心 Chief 总控房间 | 使用有层次的设备大屏、办公桌、审批提示与房间灯光 |
| 每个区域内容靠文本卡说明 | 看图就知道谁在忙、谁待审、设备正在展示什么 | 语义化多级 LOD、场景 Overlay 与可点击热点 |
| 简单白底/色带 | 中性灰白、柔和房间分区、室内家具氛围 | 整套原生素材与视觉层，不只是替换 CSS |
| 3D 编辑器与 Office View 各自呈现 | 任意自定义户型也能进入相同的 Agent 空间观察模式 | 场景源原生 JSON + Room/Seat/Device Semantic Overlay + Runtime Projection |

## 2. 从 BOSS 源码提炼出的视觉参数（观察记录，不直接复制 CSS）

本地 `../research/workstation-BOSS/index.html` 的 `:root` 位于约第 13–45 行。核心事实：

| 视觉变量 | 上游观测值 | 我们的设计原则 |
| --- | --- | --- |
| 页面底色 | `#f5f5f4` | 微暖灰白，避免纯冷灰软件后台感 |
| 左侧导航 | `#fbfbfa` | 表层很淡的暖白，导航与主舞台清晰分隔 |
| 主面板 | `#ffffff` | 白色表面，细分隔线和极轻阴影，不要深色卡片墙 |
| 主要文本 | `#171717` | 几乎黑色，极小字仍然可读 |
| 次要文本 | `#5c5c5a`、`#9a9a97` | 有层级，不用相同的灰度 |
| 分割线 | `#ececea`、`#e2e2df` | 以线和层级区分区域，少用厚重阴影 |
| 交互蓝 | `#2f7ff0` | 聚焦/拖放/当前选中专用，不把全部办公室染蓝 |
| 状态色 | 红 `#e5483b`、橙 `#e89a0c`、绿 `#1d9a57` | **必须由真实状态映射** |
| 结构圆角 | 8 / 12 / 16 / 20 px | 系统控制、面板、弹层不同层级 |
| 侧栏 / 画像栏 | 约 216 / 300 px | 中间留最大场景空间；可折叠 |
| UI 字体 | PingFang SC / HarmonyOS Sans / MiSans 等 | 与系统设置层保持同一字体策略 |

**动画实证**：上游 SVG `.seat` 具有 hover 人物露脸、头部轻抬、手臂伸出、睡眠 ZZ、空工位 hover、拖放框与被选中轮廓；源 CSS 中多处约 150–350 ms 短动画，睡眠标记约 2.2 s。上游的 `Svg.hq` 根据房间计划构造 `floor/shadow/items/walls/wshadow/labels/light` 层，包括玻璃墙、门弧线、窗户投影、绿植与家具。**效果主要由多层场景绘制，不是毛玻璃滤镜，也不是 CSS 卡片。**

### Partme 原创样式令牌（建议新建 `office-skin-tokens.css`）

不复制上游变量名和选择器，使用自己命名的设计 Token：

~~~css
.agent-office-skin {
  --office-stage: #f4f6f5;
  --office-rail: #fbfcfa;
  --office-ink: #202427;
  --office-muted: #7d8587;
  --office-line: #e2e7e5;
  --office-floor-warm: #f8f3e9;
  --office-floor-cool: #edf5f8;
  --office-floor-green: #eef6f0;
  --office-focus: #3878be;
  --office-ok: #31946f;
  --office-wait: #bf8a39;
  --office-danger: #cb6358;
  --office-radius-control: 8px;
  --office-radius-panel: 12px;
}
~~~

可看出 UI 的配色规律，但不直接复制上游造型、标牌、角色和布局比例。

## 3. 一套真正适合 Partme 的空间交互

### 页面结构（1350×768 设计约束）

- 左边 Harness 全局菜单：展开宽约 240–260；在办公室优先提供可折叠约 64–72 的窄导航。**设置入口永远不变**。
- 中间连续场景：占余下宽度；带上方悬浮工具（2D、3D、视图、适应、截图）和下方观察 Dock。
- 右边上下文栏：约 270–300；概览/房间/Agent/设备/任务是同一上下文面板，只切内容，不另开业务后台。
- 场景的三档细节：远景只显示部门、风险灯与高层 KPI；中景显示工位、人物和正在运行的任务；近景显示显示器、白板、设备和人员详情。

### 典型交互与真实系统映射

| 用户行为 | 视觉反馈 | 唯一业务事实源 |
| --- | --- | --- |
| 点击 Chief / 总控房 | 弹出目标、计划、审批入口 | Agent-PaaS + Agent-Job；未经确认不派发 |
| 点击 Agent | 工位聚焦、右侧头像/Skills/Tools/Run | Agent Registry + Job Run/Attempt |
| 从 Agent 列表拖入工位 | 原创角色坐入座位，生成 ActorPlacement | SceneRepository 持久化授权引用；不新建 Agent |
| Agent 获得已提交 RunStarted | 显示器亮起、角色开始轻微操作 | Agent-Job/Event，事件有 runId/version/occurredAt |
| ToolRequested 需审批 | 人物显示等候状态，会议区/审批角提示 | Agent-Link 审批及权限 |
| ToolCompleted | 相应设备瞬时更新结果，不擅自标“交付完成” | Tool Result / Job Event |
| RunFailed / timeout | 小红告警与处理入口；重试需要正式命令 | Job 失败事实、权限与幂等 |
| 白板绑定任务看板 | 白板实时展示授权列表与变更提示 | Project Delivery MCP Resource/Subscription |
| 会议桌进入会话 | 桌边出现实际授权参与者、议程/决议 | Agent-Link Conversation / Business MCP |
| 模型调用/网关成本 | 机柜或数据大屏显示配额、延迟、费用 | Agent-Gateway 真实统计 |
| 切换 2D / 3D / 夜景 | 只切渲染器/相机/材质，不触碰业务状态 | 同一 Scene ID + Native JSON + Semantic Overlay |

空闲 Agent 不应假定“睡觉”，状态未知不应呈现“忙碌动画”；未授权身份没有头像数据；超过时效或断线时，应取消正在工作的视觉状态，保留最后证据时间供用户核查。

## 4. 复用 MIT 编辑器，但不重做编辑器

**底层事实：** `floorplan-3d(-ai)` 的原生空间结构有 WALLS/ROOMS/家具/门窗/墙体等信息，而先前 Partme 简化 `SceneDocument v1` 不足以无损表达。

建议：

~~~text
AgentHarnessUI / Shared Settings
└── SpatialWorkspace
    ├── Edit / Floorplan Native (MIT unchanged baseline)
    │   └── FloorplanNativeDocument (几何事实 / 家具 / 材质 / 墙门窗)
    ├── Render / Office 2D Skin (原创 BOSS-like 日间微缩办公室)
    ├── Render / Office HQ 3D Skin (原创 Three.js 斜俯视沙盘)
    ├── Render / Agent Visual Views (自主实现流程 / 拓扑 / 任务可视化)
    ├── SemanticOverlay (RoomRole, SeatAnchor, ActorPlacement, DeviceBinding)
    └── RuntimeProjection (Job, Link, Gateway, MCP events, non-persistent)
~~~

**存储：** `SceneRepository` 保存整份上游原生 JSON + schema/version + 语义锚点补丁 + 资源引用；单机 Rust + SQLite，协作 Rust + PostgreSQL + 事务/乐观并发 + 操作日志。图片、3D 模型、纹理通过 AssetRepository；不能用本地浏览器存储充当正式事实源。原版 editor 的 localStorage 需要后续以最小 diff 改成 Repository Adapter 并保留基线回归。

特别强调：**办公室“运行视图”不是独立绘图编辑器**。编辑一套真实场景之后，可以应用日间浅色 Office Skin、夜间 3D HQ Skin 或执行拓扑视图。相同几何坐标和工位 ID 在视图之间保持不变。

## 5. 同作者作品的借鉴矩阵

公开 GitHub 来源：`https://github.com/cyberdaddyleo`。

| 项目 | 建议吸收的交互/视觉方法 | Partme 对应 |
| --- | --- | --- |
| `workstation-BOSS` | 中性浅色办公室、部门房间、Chief 中心、右侧画像、底部 Dock | 默认数字办公室皮肤 |
| `agent-display` 主题 HQ | 3D 微缩总部、俯视/斜看、中心 Chief、部门/项目仪表、事件流 | HQ 3D 运行皮肤 |
| `agent-display` PARK / FACTORY | 车间代表流程、工位接力、设备动作与状态 | Agent Visual Runtime / Workflow View |
| `agent-display` NEURAL / OPS | 连线/脉冲与流程工程图 | 执行拓扑、调试、工作流观察 |
| `workstation-OPC` | 每个项目是一台设备，设备带入口/收入/状态 | 项目工作台、Agent 服务机柜 |
| `workstation-teacher` / `workstation-subject-teacher` | 教室、座位拖拽、黑板与班级切换 | 互动布局与教育场景 |
| `workstation-HR` | 部门/工位、人员提醒、面试间/档案室 | 人机组织与 Agent Workforce |
| `workstation-media` | 工作室场景与日常/拍摄/排期/数据模式 | 内容工厂工作空间 |

这些仓库的许可各异，不能因“GitHub 开放源码”就当作 MIT 授权。商业端只有已核实可复用授权的代码进入源码。研究层观察的风格、常规 UI 结构与可证实的交互规律，在 Partme 中应独立实现。

## 6. 实施顺序（和用户坚持的 copy-first 一致）

| 门槛 | 可见交付 | 明确验收 |
| --- | --- | --- |
| V0 原版保真 | 两个 floorplan MIT 原版作为主空间编辑入口 | 功能矩阵：2D/3D、拖家具、门窗墙体、保存恢复、漫游、AI 功能独立验收；不要以能加载 iframe 算全部完成 |
| V1 场景数据接管 | 正式 SceneRepository + 上游存储适配、原生 JSON 可完整读写 | SQLite/PG 两模式事务、CAS、100% 上游 Native Document 回读不丢字段 |
| V2 2D BOSS-like 运行皮肤 | 连续楼宇结构、层级房间、角色美术、Chief、右侧栏、Dock | **不是 DepartmentRoom 卡片拼接**；1350×768 和缩放/平移、房间/工位点击、键盘/无障碍 |
| V3 3D HQ 运行皮肤 | Three.js cutaway、同一份家具/门窗/锚点、正交斜俯视、交互相机 | 2D ↔ 3D 位置/ID/版本不变，支持无 WebGL 降级 |
| V4 Agent/设备真实化 | 身份授权、Run 事件、会议、白板、机柜、大屏实际变化 | 真 Agent-Job Run → BFF → Agent/Device 投影；失败/断线/重放/权限严格拒绝伪实时 |
| V5 质量与风格系统 | 可主题化、性能分级、减少动效、三端适配 | 帧率与内存基线、交互 E2E、真实数据覆盖、无假完成 KPI |

### 避免再次落入“漂亮 Demo”

- 不准把原版全功能替换成若干复刻的静态形状。
- 不准把实时数据写死在 SVG、Three.js 或装饰性效果代码中。
- 不准直接搬运 BOSS/HQ 人物绘图、CSS、WebGL 或屏幕设计素材给商业产品。
- 不准把“模型图像识别菜单可见”作为实际识图验收。
- 不准把“点击派发”改成本地任务百分比变化就宣称 Agent-Job 执行成功。

## 7. 当前状态与差距

2026-11-18 静态核查：`OfficeMapView.jsx` 当前仍通过 `.om-rooms` + `DepartmentRoom` 以卡片网格呈现多个部门，尚非目标 BOSS 连续空间布局。`FloorplanReferenceView.jsx` 已可在 Harness 切换两个原版；`SpatialEditor.jsx` 和 `Spatial3D.jsx` 是此前写的独立编辑实验，不应取代原版。

**本 RFC 的产出是风格拆解、分层架构与可执行验收门槛，尚未修改具体办公室运行画面。** 真正下一步应该先完成上游功能保真 + Native Scene 无损存储，再开展独立原创 Office Skin 的视觉交付。
