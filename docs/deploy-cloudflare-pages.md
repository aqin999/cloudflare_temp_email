# Cloudflare Pages 部署说明

## 构建

在 `frontend-next` 目录运行：

```powershell
npm run build
```

或运行：

```powershell
.\scripts\build-static.cmd
```

## 上传

构建成功后会生成：

```text
out
```

将 `out` 目录作为 Cloudflare Pages 的静态站点输出目录上传即可。

## 环境变量

如果前端和 Worker 不同域名，请在构建前配置：

```text
NEXT_PUBLIC_API_BASE=https://你的-worker域名
```
