# Agent Harness UI

简体中文 | [English](README.md)

Agent Harness UI 是一套 React 三端智能体工作台，提供独立设置界面以管理智能体配置，可用于审阅界面和演练工作流；**目前尚未接入智能体运行时或生产管理服务**。

```text
浏览器（桌面 / 平板 / 手机）
  → 工作台、对话、项目 / 工作 / 创作空间
  → 独立设置界面与已有配置控制台
  → 本地模拟及浏览器演示状态
  ↛ 模型、知识库、工具、设备或持久化服务
```

macOS 可运行 `npm run desktop:macos` 构建本地工作台，使用系统浏览器授权。[桌面授权配置](docs/desktop-authorization.md)

## 快速开始

需要 Node.js 24（用于当前 TypeScript 测试运行方式）、npm，以及提供静态预览的 Python 3。编写本文档时本机版本为 Node.js 24.18.0、npm 12.2.0、Python 3.14.8；这是实测环境，不代表已验证的兼容版本范围。

```bash
git clone https://github.com/partme-ai/agent-harness-ui.git
cd agent-harness-ui
npm ci
npm run typecheck
npm run build
npm run preview -- --port 5189
```

打开 <http://127.0.0.1:5189/index.html> 查看自动布局，或打开 <http://127.0.0.1:5189/compare.html> 查看三端对比。桌面、平板、手机也可分别访问 `/desktop/index.html`、`/tablet/index.html`、`/mobile/index.html`。原有配置控制台保留在 `/admin.html`，工作台通过设置界面访问其中的页面。预览服务仅监听 `127.0.0.1` 并提供 `dist/` 静态文件，不代理后端请求。端口 `5189` 用于与本机其他项目隔离；不传 `--port` 时，继承的脚本默认使用 `5177`。

自动入口按视口宽度选择布局；三端独立入口固定展示对应设备布局。原有配置控制台 `/admin.html` 仍支持 `device=desktop|tablet|mobile` 和 `host=web|desktop|android|ipad` 参数；它们不会把浏览器变成原生宿主，也不会连接实体设备。

## 当前能力

- 桌面、平板、手机独立工作台入口及三端对比页面。
- 对话、任务列表、本地项目看板、工作与创作空间，以及独立设置界面。
- `数字办公室`作为跨办公/编程/创作模式的内置 View，具备原创部门平面布局、工位/团队详情、底部观察模式和统一设置入口；当前从授权 BFF 读取快照的接口尚未接通，无服务时明确显示未连接。
- **Agent Spatial Workspace**：在数字办公室内打开「空间设计」，编辑 2D 房间与设备、保存/恢复本地草稿、导入/导出 JSON、选择 12 套可编辑模板，并用同一 SceneDocument 切换 Three.js 3D 预览。
- **原版先行**：新增「空间设计原版」核心 View，原样引入 MIT 许可的 `floorplan-3d` 和 `floorplan-3d-ai`，完整保留上游页面；分别用独立来源运行，避免相同的场景保存键发生冲突，并隔离原版 AI 配置。启动说明及保真矩阵：[ADR-002](docs/spatial/ADR-002-copy-first-floorplan-integration.md)。
- **P3 授权接入准备**：实现 Agent 工位入驻、设备绑定和 Run 事件协议适配；后端 Agent-Job / MCP / Workbench BFF 尚未完成实际联调，未连接时不会显示模拟 Agent 或虚假执行结果。图片智能生成（P4）仍等待 P3 真实链路验收。
- [Spatial P0 协议](docs/spatial/ADR-001-scene-contract.md) · [P1 编辑器](docs/spatial/P1-editor-templates.md) · [P2 3D](docs/spatial/P2-three-renderer.md) · [P3 接入与阻塞](docs/spatial/P3-runtime-bindings-and-gate.md) · [P4 待执行设计](docs/spatial/P4-image-import-gated-design.md)。
- [BOSS 工作台深度调研与原创整合](docs/workstation-boss-deep-research.md) · [办公室前端与数据契约](docs/office-view-integration.md)。参考项目采用自定义非商业许可，未复制其代码或图片资产。
- [BOSS + Agent Display 视觉语言整合 RFC](docs/spatial/RFC-boss-office-visual-language.md)：记录 BOSS 白色办公室、Agent HQ 3D 沙盘、Scene Skin 与真实 Runtime 分离、编辑器保真门槛。本文是设计规范，不代表目标画面已完成。
- 模型服务与网关规则、知识库与共享空间、智能体、资源、系统管理等菜单和交互页面。
- 模型选择、知识库、智能体配置、试聊、发布、绑定设备的本地引导流程；检查与回复均在前端模拟。
- 原有配置路由见 [`src/catalog.ts`](src/catalog.ts)，新设置菜单映射见 [`workspace/shared/settings/harness_sections.js`](workspace/shared/settings/harness_sections.js)。

工作台空间和任务分组使用浏览器本地存储。原有配置记录仍由旧控制台的内存状态管理；设置页切换时控制台保持挂载，但页面刷新会重置这些记录。本仓库未提供真实模型调用、文档解析、MCP、工具执行、设备接入或服务端持久化。相关服务接入并完成验证前，界面流程应视为本地演练。

## 源码结构

| 路径 | 职责 |
|:---|:---|
| `workspace/` | 三端工作台、设置外壳与本地交互状态 |
| `src/main.tsx`, `src/Shell.tsx` | 原有配置控制台入口与外壳 |
| `src/pages/` | 功能页面与弹窗 |
| `src/catalog.ts`, `src/shell_layout.ts` | 路由与导航 |
| `src/state.ts`, `src/context.tsx` | 演示数据与会话状态 |
| `src/compare.tsx` | 三端对比入口 |
| `scripts/build.mjs`, `scripts/build-workspace.mjs`, `scripts/serve.py` | 静态构建与本地预览 |
| `tests/` | 源码与行为检查 |
| `docs/` | 设计说明和流程记录 |

[`package.json`](package.json) 中的私有应用版本为 `0.1.0`。锁定的前端依赖包括 React 19.2.0、Ant Design 6.6.5、TypeScript 5.9.3 和 esbuild 0.28.2。仓库没有记录 npm 发布包或发布渠道。

## 开发与验证

```bash
npm run typecheck
npm test
npm run build
```

`npm run build` 生成工作台三端入口、`dist/compare.html` 和原有配置控制台 `dist/admin.html`。执行 `npm run preview` 前需先完成构建。全量测试存在已知的仓库夹具缺口：[`tests/gugong-figma.test.ts`](tests/gugong-figma.test.ts) 引用了当前检出版本中不存在的 `evidence/gugong-figma/colors-audit.json`。恢复该文件或依据可核实的源数据修订测试前，不能宣称 `npm test` 全量通过。

仓库没有提交 CI 工作流。对后续变更，应运行相关测试、类型检查、构建，并检查目标尺寸，再报告具体已验证范围。

## 许可证

本仓库使用 [MIT 许可证](LICENSE)。迁入的工作台源码保留了[上游 MIT 声明](workspace/UPSTREAM-LICENSE)；设置界面适配层的第三方声明保留于 `workspace/third_party/zcode/LICENSE`。
