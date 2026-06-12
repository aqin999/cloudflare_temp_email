# Cloudflare Temp Email - frontend-next

独立 Next.js 前端目录，用于连接 Cloudflare Temp Email Worker/API。

## 常用命令

```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm run build
```

## 目录结构

```text
frontend-next/
├─ public/          # favicon、logo、manifest、service worker
├─ scripts/         # Windows 本地启动/构建/预览/部署辅助脚本
├─ src/
│  ├─ app/          # Next.js App Router 页面
│  ├─ components/   # 业务组件与 UI 组件
│  ├─ hooks/        # React Query / 业务 hooks
│  ├─ lib/          # API client、鉴权、邮件解析、Query Provider
│  ├─ stores/       # Zustand 本地状态
│  ├─ types/        # 领域类型定义
│  └─ utils/        # 格式化、HTML 清洗、密码/邮件工具
├─ docs/            # 部署说明与检查清单
└─ *.config.*       # Next.js / ESLint / PostCSS / TypeScript 配置
```

## 环境变量

```env
NEXT_PUBLIC_API_BASE=https://your-worker.example.com
```

## Windows 辅助脚本

```powershell
.\scripts\start-dev.cmd
.\scripts\build-static.cmd
.\scripts\preview-static.cmd
.\scripts\deploy-pages.cmd
```

更多部署说明见：

- `docs/deploy-cloudflare-pages.md`
- `docs/deploy-checklist.md`