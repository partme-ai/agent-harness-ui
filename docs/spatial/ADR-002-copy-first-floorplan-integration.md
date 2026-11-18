# ADR-002 · Floorplan 上游优先（Copy First, Adapt Later）

日期：2026-11-18 · 状态：**原版源码复制、独立运行、Harness 接入已实现；数据模型适配未开始**。

## 为什么改变方案

之前 `SpatialEditor` / `Spatial3D` 只重做了部分房间和设备绘制，无法替代两个参考项目已有的完整操作能力。对于具有可复用许可与成熟运行代码的项目，正确工作方式是：

1. **按固定提交复制上游代码、许可证和文档，确保与原文件字节一致**，形成可以返回的兼容基线。
2. **未经修改直接运行原版**，记录其完整功能而不是先调整数据模型。
3. **只做 Host 集成**（菜单、隔离、稳定预览路径、来源与许可），不改变原版页面内的工具和行为。
4. 在功能回归基线稳定后，才编写**非破坏性适配层**，使其模型、工位和 Agent Fabric 连接逐步合流。
5. 任何改动导致参考功能退化，都可以回退到 0 修改的原始基线。

## 上游版本锁定与审计

| 参考仓库 | 固定提交 | 未修改 index.html SHA256 | 许可 |
| --- | --- | --- | --- |
| `wy51ai/floorplan-3d` | `730ec0923a018fdf38b4687c5ef385c7dcac451f` | `66432359c7043ca35f2318c33a4b81bcb179df968d0e94b235d323881d2ca353` | MIT |
| `faye25tom/floorplan-3d-ai` | `a575a3c330a5a54b5abad156eabbe517639d889b` | `6c1aa55e9b8e38315870649f09a7e20d12612f9f2e8fcdc283665542babd988c` | MIT |

两个项目从 `../research/<repo>` 的 Git HEAD 通过 `git archive` 复制到 `workspace/third_party/<repo>`，保留上游 README 与 LICENSE。构建时复制到 `dist/reference/<repo>`，绝不编译或修改 `index.html`；`tests/floorplan-vendor-integrity.test.ts` 校验字节 SHA256。未来升级上游必须单独修改锁定的提交和哈希并重新跑功能验收。BOSS 工作台的自定义非商业许可**不适用**此 MIT 复制策略。

## 为什么必须三个浏览器来源

Harness 位于本地预览 `127.0.0.1:5189`，开源原版分别由 `127.0.0.1:5187` 和 `127.0.0.1:5188` 运行。

两版原项目都使用 `localStorage['huxing-design-v1']`。即使放在同一个端口的不同 URL 路径下，它们仍共享 localStorage，会造成场景保存冲突。AI 版还使用 `localStorage['huxing_ai_config']` 保留模型配置和可选 API Key。

所以两份原版和 Harness **必须使用不同 Origin**。通过 `iframe` 在 UI 中选择原版，并保留 `sandbox` 权限边界；部署时给两个原版配置独立的 HTTPS 来源，设置对象 `window.__AGENT_FABRIC_FLOORPLAN_ORIGINS__`：

~~~js
window.__AGENT_FABRIC_FLOORPLAN_ORIGINS__ = {
  "floorplan-3d": "https://floorplan-view.example.com",
  "floorplan-3d-ai": "https://floorplan-ai.example.com",
};
~~~

以上是**部署格式示例，不是真实部署地址**。实际生产还需反向代理、HTTPS、严格 CSP 的 frame-src / frame-ancestors 允许清单及凭据安全审查。不要把第三方 AI Key 复制到 Harness 的 Settings 中，也不要认为直接浏览器 API 调用天然适合企业级密钥管理。

### Mac 本地启动

终端 1：

~~~bash
cd /Users/wandl/workspaces/workspace-partme-ai/agent-hernes-ui
npm run build
npm run preview:floorplans
~~~

终端 2：

~~~bash
cd /Users/wandl/workspaces/workspace-partme-ai/agent-hernes-ui
npm run preview -- --port 5189
~~~

打开 `http://127.0.0.1:5189/desktop/index.html?surface=floorplan-originals`，点击「空间设计原版」，选择原版或 AI 版本。原始地址可分别独立打开 `http://127.0.0.1:5187/floorplan-3d/index.html` 与 `http://127.0.0.1:5188/floorplan-3d-ai/index.html`。

## 功能保真矩阵（原始源支持 ≠ 已完成全部交互回归）

| 功能 | 原版 floorplan-3d | AI 增强版 | 证据状态 |
| --- | --- | --- | --- |
| SVG 户型、家具库与拖拽 | 上游代码具备 | 上游代码具备 | 浏览器界面可见；未逐个拖放验收 |
| 撤销重做、墙体、尺寸、导出 | 上游代码具备 | 上游代码具备 | 原版源码/README 核查；需交互回归 |
| Three.js 3D 鸟瞰/漫游/墙体显示 | 上游代码具备 | 上游代码具备 | AI 原版 3D 在 Mac 浏览器实际渲染成功 |
| 4 套原始户型预置 | — | 上游代码具备 | 原版预置入口已看到；模板切换待回归 |
| AI 图片上传/多模态识图 | — | 上游代码具备 | 原版识图菜单和 API 设置已看到；真实模型未调用 |
| 免 Key 演示解析 | — | 上游代码具备 | 原版菜单已看到；不算真实识图验收 |
| 自由拼搭与自动软装 | — | 上游代码具备 | 复制未修改源码，功能专项交互待回归 |
| 自己的本地保存键、模型 API 配置 | 有 | 有 | 源码核查；分别部署独立 Origin，避免冲突 |

**本轮实测**：Mac 1440×813 浏览器，两个原版独立打开；Harness 内切换两份原版显示正常；AI 原版实际生成 3D 场景；AI 原版的预置户型/识图/手动拼搭入口可访问。尚未完成 AI 真实图像识别、所有交互键盘/移动端回归与跨源保存长期可靠性验证。

## 后续改造原则：**不要把成熟的上游能力丢掉**

原版场景的关键结构是 `ROOMS / WALLS / WINS` 以及 `state={furniture, rooms, demolished, measures}`。内部尺寸采用毫米，支持门窗、材质、墙体改造与完整家具模型。

当前 Partme `SceneDocument v1` 只含 `rooms/objects/placements/bindings` 等简化空间字段，**不能无损表达上游的门窗/墙体结构与家装语义**。因此不能“转换一下数据”后直接替换原始编辑器；这会再次损失成熟功能。

优先采用 **Upstream-Native Document（完整保留原 JSON） + Lossless Adapter + Spatial Overlay**：

- 源文档：原版编辑器和 JSON 继续作为空间形态的事实来源；不在 Partme UI 里重写墙体/家具编辑器。
- 兼容映射：逐步定义可回写、不丢字段的数据桥接协议；在双向往返完全验证前，禁止用简化 SceneDocument 覆盖上游文档。
- Agent 层：独立保存 Agent 身份、工位语义锚点、工具和业务 MCP 绑定；不能写入原版 API Key、租户信息或任务完成标记。
- 动态投影：Agent-Job/Link 真实事件驱动 Overlay、设备/白板/会议屏；MCP ACK 不等于业务完成。
- 设置：仍使用 Harness Settings，业务授权、模型网关与密钥由 Partme 安全服务管理；原版模型调用仅属于保真研究基线，生产必须改用受控 Gateway。

### 下一阶段验收门槛

1. 两个原版完成**特性矩阵回归**，不能只观察到图片即宣称全部可用。
2. 输出 Upstream 原生 JSON 数据结构映射表及无法无损映射的字段清单。
3. 设计带版本、schema、原生扩展字段的兼容层，用真实导入/导出 round-trip 样例保证无损。
4. 最终在独立 adapter 分支实现 2D/3D 数据适配，逐项引入 Agent 工位、白板和事件，保证任一步都有可回退上游基线。
5. 任何原版被替换前，必须证明至少所有已验收的编辑/漫游/导出/识图特性没有退化。

**注意**：本轮复制和嵌入不代表已经融合 SceneDocument v1、P3 真实 Agent 数据或者 P4 真实识图。这些工作的验证与交付应该独立进行。
