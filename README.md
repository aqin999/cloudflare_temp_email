<p align="center">
  <img src="./public/logo.png" width="72" height="72" alt="自用自建邮箱 Logo" />
</p>

<h1 align="center">自用自建邮箱前端</h1>

<p align="center">
  面向 Cloudflare Temp Email Worker/API 的现代化邮件工作台与管理后台。
</p>

这是一个独立的 Next.js 静态前端项目，提供临时邮箱创建与恢复、收发邮件、附件管理、用户中心以及完整管理员工作区。项目只包含前端，需要连接兼容的 Cloudflare Temp Email Worker/API 才能使用真实邮件和管理功能。

## 功能概览

### 邮箱工作台

- 创建新的临时邮箱，或使用 JWT 凭据恢复已有邮箱。
- 收件箱支持搜索、分页/无限滚动、舒适/紧凑密度和桌面阅读窗格。
- 查看纯文本、HTML 正文、原始邮件信息与附件。
- 默认阻止远程图片，减少追踪像素泄露阅读状态。
- 支持邮件翻译；每次发送正文到第三方翻译服务前都会单独确认。
- 查看发件箱、编写邮件、回复、转发和删除邮件。
- S3/R2 附件上传、下载、刷新与删除。
- 普通用户登录后可绑定、切换和管理多个邮箱地址。

### 管理后台

- 地址、收件、未知邮件和发件记录的查询、分页与批量操作。
- 管理员直接创建邮箱，并支持随机邮箱名称和地址预览。
- 查看 Worker 只读配置，支持分类、搜索、状态筛选和敏感值遮罩。
- 高级功能覆盖账号策略、发件权限、用户、OAuth2、Webhook、Telegram、IP 风控、AI 提取、自动清理和数据库维护。
- 管理概览提供真实统计、最近收发件和常用任务入口。
- 管理页面与收件箱共用同一套工作区导航，不会切换成独立后台壳层。

### 界面体验

- 桌面侧栏、移动端底部导航和响应式主从阅读布局。
- 浅色/深色模式，以及 Emerald、Ocean、Cyan、Indigo、Graphite 配色。
- 基于本地存储保留主题、列表密度、阅读窗格和刷新偏好。
- 所有主要路由均可静态导出并部署到 Cloudflare Pages。

## 技术栈

| 类别 | 技术 |
| --- | --- |
| 框架 | Next.js 16、React 19、TypeScript |
| 样式 | Tailwind CSS 4、CSS Variables |
| 组件 | Radix UI、shadcn/ui 风格组件、Lucide Icons |
| 数据请求 | TanStack Query |
| 本地状态 | Zustand Persist |
| 邮件解析 | PostalMime、mail-parser-wasm、DOMPurify |
| 部署 | Next.js Static Export、Cloudflare Pages、Wrangler |

## 环境要求

- Node.js 20 或更高版本
- npm
- 可访问的 Cloudflare Temp Email Worker/API
- Wrangler，仅在本地预览或命令行部署 Cloudflare Pages 时需要

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置 Worker/API

复制环境变量模板：

```powershell
Copy-Item .env.example .env.local
```

编辑 `.env.local`：

```env
NEXT_PUBLIC_API_BASE=https://your-worker.example.com
```

如果前端与 Worker 使用同一域名且由同一来源代理 API，可以将该变量留空。`NEXT_PUBLIC_*` 变量会在构建时写入静态资源，修改后需要重新构建。

### 3. 启动开发服务器

```bash
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)。

Windows 也可以直接运行：

```powershell
.\scripts\start-dev.cmd
```

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动本地开发服务器 |
| `npm run typecheck` | 执行 TypeScript 类型检查 |
| `npm run lint` | 检查 `src` 下的 TypeScript/React 代码 |
| `npm run lint:fix` | 自动修复可处理的 ESLint 问题 |
| `npm run build` | 生成生产静态站点到 `out/` |
| `npm run start` | Next.js 标准启动命令；本项目静态导出预览优先使用 Wrangler |

推荐在提交或部署前运行：

```bash
npm run typecheck
npm run lint
npm run build
```

## 页面路由

### 邮箱与用户

| 路由 | 页面 |
| --- | --- |
| `/` | 首页、创建/恢复邮箱入口和账号登录 |
| `/inbox/` | 收件箱 |
| `/send/` | 发件箱 |
| `/compose/` | 写邮件 |
| `/addresses/` | 创建、恢复和切换邮箱地址 |
| `/attachments/` | S3/R2 附件管理 |
| `/user/` | 普通用户中心 |
| `/settings/` | 当前浏览器的体验偏好与连接诊断 |

### 管理后台

| 路由 | 页面 |
| --- | --- |
| `/admin/login/` | 显式管理员登录页 |
| `/admin/` | 管理概览 |
| `/admin/address/` | 邮箱地址管理 |
| `/admin/new_address/` | 创建邮箱 |
| `/admin/mails/` | 全站收件 |
| `/admin/mails_unknow/` | 未知邮件 |
| `/admin/sendbox/` | 全站发件记录 |
| `/admin/worker/` | Worker 配置总览 |
| `/admin/advanced/` | 高级设置与维护功能 |

除 `/admin/login/` 外，管理路由与邮箱功能共用同一个工作区壳层，保留统一侧栏、顶部栏和移动导航。

## 鉴权与本地状态

前端根据 Worker 的接口约定发送以下凭据：

- 邮箱 JWT：`Authorization: Bearer <token>`
- 站点访问密码：`x-custom-auth`
- 管理员密码：`x-admin-auth`
- 普通用户凭据：`x-user-token`、`x-user-access-token`

这些凭据以及界面偏好保存在当前浏览器的 `localStorage` 中。部署到生产环境时应使用 HTTPS，不要在共享设备上保留会话；退出或清除浏览器站点数据可以移除本地凭据。

如果前端与 Worker 跨域部署，Worker 的 CORS 配置需要允许前端来源，以及应用实际使用的认证请求头。

## 附件说明

附件功能依赖 Worker 的 S3/R2 接口和相关后端环境变量。当前 Worker 发信 JSON 接口不发送真正的 MIME 附件；写邮件页面会先上传文件，再把生成的下载链接追加到邮件正文。

未启用附件接口时，附件管理页会显示明确状态，选择的本地文件不会随邮件发送。

## 静态构建与部署

项目在 `next.config.js` 中启用了：

```js
output: "export"
images: { unoptimized: true }
trailingSlash: true
```

执行构建：

```bash
npm run build
```

成功后应生成：

```text
out/index.html
```

### 本地预览静态产物

```powershell
.\scripts\preview-static.cmd
```

该脚本使用 `wrangler pages dev out` 预览静态导出结果。

### 部署到 Cloudflare Pages

Cloudflare Pages 推荐配置：

| 配置项 | 值 |
| --- | --- |
| Build command | `npm run build` |
| Build output directory | `out` |
| Environment variable | `NEXT_PUBLIC_API_BASE` |

也可以在 Windows 中运行：

```powershell
.\scripts\deploy-pages.cmd
```

脚本会先构建，再调用 `wrangler pages deploy out`。首次使用 Wrangler 时需要完成 Cloudflare 登录和项目选择。

## 目录结构

```text
frontend-next/
├─ public/                 # Logo 与 favicon
├─ scripts/                # Windows 开发、构建、预览与部署脚本
├─ src/
│  ├─ app/                 # Next.js App Router 页面与全局样式
│  ├─ components/
│  │  ├─ address/          # 邮箱创建与凭据恢复
│  │  ├─ admin/            # 管理后台与高级设置
│  │  ├─ attachment/       # 附件管理
│  │  ├─ compose/          # 写邮件
│  │  ├─ inbox/            # 收件/发件列表
│  │  ├─ layout/           # 统一工作区、侧栏与顶部栏
│  │  ├─ mail/             # 邮件详情与隔离 HTML 渲染
│  │  ├─ ui/               # 基础 UI 组件
│  │  └─ user/             # 普通用户中心
│  ├─ hooks/               # TanStack Query 业务 Hooks
│  ├─ lib/                 # API Client、鉴权、邮件解析与 Provider
│  ├─ stores/              # Zustand 本地状态
│  ├─ types/               # 领域类型
│  └─ utils/               # 格式化、HTML 清理和邮件工具
├─ docs/                   # 部署、研究与优化记录
├─ .env.example            # 环境变量模板
├─ next.config.js          # 静态导出配置
└─ package.json
```

## 常见问题

### 页面能打开，但接口请求失败

确认 `NEXT_PUBLIC_API_BASE` 指向 Worker 根地址，不要在末尾重复拼接 API 路径。检查浏览器网络面板中的 CORS、Cloudflare 安全规则和接口状态。

### 管理后台返回 401

确认 Worker 已配置 `ADMIN_PASSWORDS`，并使用相同密码登录。如果 Worker 还配置了站点访问密码 `PASSWORDS`，请在管理员登录页同时填写站点访问密码。

### 附件页面显示未启用

确认 Worker 已配置 S3/R2 存储，并实现 `/api/attachment/list`、上传、下载和删除接口。

### 修改 API 地址后页面仍请求旧域名

`NEXT_PUBLIC_API_BASE` 是构建时变量。删除旧的构建产物并重新执行 `npm run build`，然后重新上传 `out/`。

### Cloudflare Pages 部署后子路由异常

确认上传的是 `out/` 目录内容，并保留静态导出生成的路由目录。当前项目使用 `trailingSlash: true`，每个路由都会生成对应目录和 `index.html`。

## 相关文档

- [Cloudflare Pages 部署说明](./docs/deploy-cloudflare-pages.md)
- [部署检查清单](./docs/deploy-checklist.md)
- [前端优化计划与交接](./docs/frontend-optimization-plan.md)
- [竞品研究记录](./docs/frontend-competitive-research.md)

## 隐私提示

- 远程图片默认阻止，用户可以按邮件临时允许加载。
- 翻译功能由 MyMemory 提供，只在用户确认后发送当前邮件的纯文本正文，最多 4,500 个字符。
- 邮箱、用户和管理员凭据只保存在当前浏览器，不会由此前端项目额外同步到其它服务。
