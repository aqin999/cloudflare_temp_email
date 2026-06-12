# Cloudflare Pages 部署检查清单

## 构建前

- 确认只在 `frontend-next` 目录执行命令。
- 确认 `.env.local` 中的 `NEXT_PUBLIC_API_BASE` 指向正确 Worker/API 地址。
- 确认 `next.config.js` 已启用 `output: "export"` 和 `images.unoptimized: true`。

## 构建

```powershell
cd C:\Users\Administrator\Desktop\cloudflare_temp_email-1.8.0\frontend-next
.\scripts\build-static.cmd
```

构建成功后必须存在：

```text
out\index.html
```

## 本地预览

```powershell
.\scripts\preview-static.cmd
```

重点检查：

- 首页、用户登录、管理员入口是否正常。
- 收件箱、发件箱是否能连接 Worker。
- 邮件详情 HTML、图片、附件是否显示正常。
- 管理后台是否能登录、刷新、分页、保存配置。

## 上传 Cloudflare Pages

方式一：命令行部署：

```powershell
.\scripts\deploy-pages.cmd
```

方式二：Cloudflare 控制台手动上传：

- Pages → Create project → Upload assets
- 上传 `frontend-next\out` 目录内容。

## 发布后检查

- 浏览器强制刷新，确认静态资源没有 404。
- 登录普通用户，确认左侧不显示管理员。
- 点击 LOGO 5 次输入管理员密码，确认可进入后台。
- 后台 Dashboard 健康状态为在线。
- 高级功能修改后出现“有未保存修改”，保存后恢复正常。
