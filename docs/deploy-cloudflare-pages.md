# Cloudflare Pages 部署指南

本文说明如何将 `frontend-next` 构建为静态站点并部署到 Cloudflare Pages。该项目只负责前端页面，真实邮件、邮箱、用户和管理员数据由 Cloudflare Temp Email Worker/API 提供。

## 前置条件

- Node.js 20 或更高版本
- npm
- 已部署且可访问的 Worker/API
- Wrangler 登录状态，或可访问 Cloudflare Pages 控制台

确认当前目录是：

```text
frontend-next/
```

## 配置 API 地址

创建本地环境文件：

```powershell
Copy-Item .env.example .env.local
```

设置 Worker 根地址：

```env
NEXT_PUBLIC_API_BASE=https://your-worker.example.com
```

注意：

- 不要在 `NEXT_PUBLIC_API_BASE` 末尾重复添加 `/admin`、`/api` 或 `/user_api`。
- 该变量会在构建时写入前端资源，修改后必须重新构建。
- 如果前端与 Worker 同源且由同一站点转发 API，可以留空。
- `.env.local` 不应提交到公共仓库。

## 构建静态站点

```powershell
npm install
npm run typecheck
npm run lint
npm run build
```

构建配置来自 `next.config.js`：

```js
{
  output: "export",
  images: { unoptimized: true },
  trailingSlash: true,
}
```

构建成功后必须存在：

```text
out/index.html
```

Windows 也可以使用：

```powershell
.\scripts\build-static.cmd
```

## 本地预览

推荐用 Wrangler 预览最终静态产物：

```powershell
.\scripts\preview-static.cmd
```

该脚本执行 `wrangler pages dev out`。预览时重点检查：

- `/`、`/addresses/`、`/inbox/`、`/compose/` 是否能打开。
- `/admin/login/` 和 `/admin/` 是否能进入正确的管理员流程。
- 刷新页面后静态路由仍然可访问。
- 浏览器网络请求是否指向正确的 Worker 地址。

## Cloudflare Pages 配置

在 Pages 项目中配置：

| 配置项 | 值 |
| --- | --- |
| Framework preset | `Next.js` 或 `None` |
| Build command | `npm run build` |
| Build output directory | `out` |
| Root directory | `frontend-next`，如果仓库根目录不是本项目则填写实际路径 |
| Node.js version | `20` 或更高版本 |
| Environment variable | `NEXT_PUBLIC_API_BASE=https://your-worker.example.com` |

如果使用 Pages 控制台上传静态资源，上传 `out/` 目录内容，不要上传整个项目目录。

## 命令行部署

```powershell
wrangler login
.\scripts\deploy-pages.cmd
```

或者手动执行：

```powershell
npm run build
npx wrangler pages deploy out
```

首次部署时，Wrangler 会要求选择或创建 Pages 项目。发布前确认当前账号和项目名称正确。

## Worker 与 CORS

当前前端可能发送以下请求头：

```text
Authorization
Content-Type
x-lang
x-admin-auth
x-custom-auth
x-user-token
x-user-access-token
```

当 Pages 与 Worker 跨域时，Worker 必须允许 Pages 域名作为来源，并允许实际使用的请求方法和请求头。不要使用 `*` 放开带有敏感鉴权头的生产接口，建议配置明确的 Pages 域名。

## 发布后检查

1. 强制刷新页面，确认 JS、CSS 和图片没有 404。
2. 创建或恢复一个测试邮箱，确认地址、凭据和收件箱可用。
3. 检查收件、发件、写邮件和附件页面的 API 请求。
4. 使用普通用户登录，确认用户中心和邮箱绑定正常。
5. 使用管理员账号登录 `/admin/login/`，确认概览、地址、邮件、Worker 配置和高级功能可访问。
6. 在桌面和 390px 移动视口检查导航、邮件阅读器和表单是否溢出。
7. 检查 Worker 日志、CORS 和鉴权失败响应，确认没有把密码或 JWT 输出到页面日志。

## 回滚

Cloudflare Pages 的回滚应使用上一条已验证的部署版本。回滚后重新执行“发布后检查”，特别是 API 地址、管理员登录和静态子路由检查。

## 相关文件

- `next.config.js`：静态导出配置。
- `.env.example`：环境变量模板。
- `scripts/build-static.cmd`：Windows 静态构建。
- `scripts/preview-static.cmd`：本地静态预览。
- `scripts/deploy-pages.cmd`：构建并部署 Pages。
- `docs/deploy-checklist.md`：发布前逐项检查清单。
