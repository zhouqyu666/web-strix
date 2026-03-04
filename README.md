# web-strix

基于 **Strix CLI** 的 Web 安全扫描平台，提供模型配置、扫描任务提交、报告查询、审计与可观测能力。

> 将命令行扫描能力产品化为可视化、可追踪、可审计的 Web 工作流。

## 项目介绍

`web-strix` 是一个 Next.js 15 应用，核心定位是“Strix 扫描编排层 + 结果展示层”。

- 配置层：模型配置管理（创建/列表/激活）
- 执行层：任务入队、运行、状态流转
- 结果层：报告列表、详情、下载 token
- 安全层：参数白名单、路径保护、日志脱敏
- 观测层：trace_id 传播、结构化日志、基础 metrics

## 功能清单

| 功能名称 | 功能说明 | 技术栈 | 更新时间 | 版本 |
|---|---|---|---|---|
| 模型配置管理 | 新增、列表、激活模型配置；密钥仅服务端存储与掩码展示 | Next.js API + SQLite | 2026-03-04 | v0.1.0 |
| 扫描任务提交 | 提交 target/scan_mode/instruction 创建任务并入队 | Next.js API + Runner | 2026-03-04 | v0.1.0 |
| 报告查询 | 报告列表、详情、摘要信息展示 | React + App Router | 2026-03-04 | v0.1.0 |
| 下载令牌 | 报告/日志通过短时效签名 token 访问 | Token Signer | 2026-03-04 | v0.1.0 |
| 可观测性 | trace_id、结构化日志、指标快照 | Logger + Metrics | 2026-03-04 | v0.1.0 |
| 回归校验 | Batch2/3/4/8/9/10 检查脚本 | Node Check Scripts | 2026-03-04 | v0.1.0 |

## 安装说明

### 环境要求

- Node.js **22+**（项目使用 `node:sqlite`）
- npm 10+
- 已安装并可执行 `strix`（或通过 `STRIX_BIN` 指定）

### 安装步骤

```bash
# 1) 进入项目目录
cd /data/web-strix

# 2) 安装依赖
npm install

# 3) 配置环境变量
cp .env.example .env

# 4) 启动开发服务
npm run dev
```

## 使用说明

### 快速开始

1. 打开 `http://localhost:3000`
2. 进入 `/settings/models` 创建并激活模型配置
3. 进入 `/scans/new` 提交扫描任务
4. 进入 `/reports` 查询扫描结果并查看详情

### 配置说明

`.env` 主要变量：

| 变量名 | 说明 |
|---|---|
| `APP_VERSION` | 健康检查返回版本 |
| `DATABASE_URL` | SQLite 数据库路径 |
| `STRIX_BIN` | Strix 可执行命令 |
| `NEXT_PUBLIC_APP_BASE_URL` | 前端基地址 |
| `SECRETS_DIR` | 服务端密钥存储目录 |
| `DOWNLOAD_TOKEN_SECRET` | 下载 token 签名密钥 |
| `LOG_LEVEL` | 日志等级（`info`/`debug`） |
| `HEALTH_REQUIRE_DOCKER` | 是否将 Docker 设为健康硬条件 |

### 使用示例

```bash
# 运行全部检查
npm run test

# 构建验证
npm run build

# 一键回归 + 构建
npm run check
```

## 项目结构

```text
web-strix/
├── app/
│   ├── api/
│   │   ├── health/route.ts
│   │   ├── model-configs/route.ts
│   │   ├── model-configs/[id]/activate/route.ts
│   │   ├── scan-jobs/route.ts
│   │   ├── scan-jobs/[id]/route.ts
│   │   └── scan-jobs/[id]/report/route.ts
│   ├── settings/models/page.tsx
│   ├── scans/new/page.tsx
│   ├── reports/page.tsx
│   └── reports/[id]/page.tsx
├── components/
├── lib/
│   ├── db/
│   ├── runner/
│   ├── security/
│   └── observability/
├── migrations/
├── tests/
├── package.json
└── README.md
```

## 技术栈

| 技术 | 版本 | 用途 |
|---|---|---|
| Next.js | 15.5.12 | Web 应用与 API 路由 |
| React | 19.0.0 | 前端 UI |
| TypeScript | 5.9.3 | 类型系统 |
| Node.js SQLite (`node:sqlite`) | Node 22+ | 元数据存储 |
| Strix CLI | 环境提供 | 安全扫描执行 |

## 文档地址

- 项目 README（当前文档）
- 规划文档：`/data/task_plan.md`
- 过程记录：`/data/progress.md`
- 发现记录：`/data/findings.md`

## API 概览

| 接口 | 说明 |
|---|---|
| `GET /api/health` | 健康检查 + metrics |
| `GET /api/model-configs` | 模型配置列表 |
| `POST /api/model-configs` | 创建模型配置 |
| `PATCH /api/model-configs/:id/activate` | 激活配置 |
| `GET /api/scan-jobs` | 任务列表 |
| `POST /api/scan-jobs` | 创建任务 |
| `GET /api/scan-jobs/:id` | 任务详情 |
| `GET /api/scan-jobs/:id/report` | 报告元信息与下载 token |

## 开发指南

### 本地开发

```bash
npm install
npm run dev
```

### 构建部署

```bash
npm run build
```

生产地址：
- https://web-strix.vercel.app

### 贡献指南

1. 新功能按批次拆分提交（Batch 风格）
2. 提交前执行：`npm run check`
3. 保持 API 错误结构、trace 头、日志脱敏策略一致

## 常见问题（FAQ）

<details>
<summary>为什么会看到 SQLite ExperimentalWarning？</summary>

项目依赖 `node:sqlite`，在当前 Node 版本会提示实验特性警告，不影响当前功能运行。
</details>

<details>
<summary>为什么任务失败仍可能有报告记录？</summary>

任务结束会统一落库结果元数据。若报告结构不匹配解析器，会记录 warning 并返回零摘要，便于排障追踪。
</details>

<details>
<summary>为什么 /api/health 在某些环境不依赖 Docker？</summary>

通过 `HEALTH_REQUIRE_DOCKER=false` 可将 Docker 从硬健康条件降级为观测项，以兼容不同部署环境。
</details>

## 技术交流群

- 待补充（按团队/社区实际渠道填写）

## 作者联系

- GitHub: https://github.com/wwwzhouhui
- 邮箱：待补充

## 打赏

- 待补充（如不需要可删除本章节）

## 项目统计

### 代码与质量状态

- 批次完成：Batch 1 ~ Batch 10
- 当前检查链路：`npm run test` + `npm run build` + `npm run check`

### 版本历史

- `v0.1.0`：MVP 版本，完成配置、扫描、报告、安全与可观测闭环

## 路线图

- [ ] 浏览器级 E2E 自动化测试
- [ ] 报告对比能力（v1.1）
- [ ] 细粒度权限与多租户隔离
- [ ] metrics 外部导出与告警联动

## License

SPDX-License-Identifier: MIT

## Star History

如果觉得项目有帮助，欢迎 Star。

> 将仓库公开后，可替换为实际图表：

```markdown
[![Star History Chart](https://api.star-history.com/svg?repos=<owner>/<repo>&type=Date)](https://www.star-history.com/#<owner>/<repo>&Date)
```