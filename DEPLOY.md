# AI 每日资讯 — Vercel 部署指南

## ✅ 代码已推送

仓库地址：https://github.com/liqinzhi227727-cell/ai-news-daily

## 🚀 部署步骤（3 步，约 2 分钟）

### 第 1 步：打开 Vercel

访问：https://vercel.com/new/imports

### 第 2 步：登录 GitHub

点击 **"Continue with GitHub"**，授权 Vercel 访问你的仓库。

### 第 3 步：选择仓库

在 **"Import Git Repository"** 列表中找到 **ai-news-daily**，点击 **Import**。

- **Project Name**: `ai-news-daily`（默认即可）
- **Framework Preset**: 自动识别为 **Next.js** ✅
- 其他全部保持默认

直接点 **Deploy**，等待约 1-2 分钟。

## 🎉 部署成功

你会得到一个 Vercel 自动分配的域名：

```
https://ai-news-daily.vercel.app
```

把这个链接发给任何人，他们就能看到你收集的 AI 资讯了！

---

## ⚙️ 功能说明

| 功能 | 说明 |
|------|------|
| 自动爬取 | 每天早上 7:00 UTC 自动从 6 大新闻源抓取 |
| 中文翻译 | 支持一键切换中文/英文视图 |
| 排序筛选 | 最新 / 高评 / 来源排序，支持按来源筛选 |
| 点击跳转 | 点击任意新闻卡片可进入详情页阅读 |
| 缓存优化 | 10 分钟内重复访问直接返回缓存，秒开 |

---

## 🔧 可选配置

### 接入真实翻译 API（可选）

在 Vercel 项目设置中添加环境变量：

```
TRANSLATION_PROVIDER=openai
OPENAI_API_KEY=sk-xxx
```

### 自定义域名

在 Vercel Dashboard → Settings → Domains 绑定你自己的域名。

### 修改定时任务时间

编辑 `vercel.json` 中的 `schedule` 字段，例如：

```json
{
  "crons": [
    {
      "path": "/api/cron/daily",
      "schedule": "0 7 * * *"  // 每天 UTC 7:00
    }
  ]
}
```

> 注意：Vercel Cron 使用 UTC 时间。北京时间 = UTC + 8，所以上面配置 = 北京时间 15:00。
> 如果要北京时间早上 7:00 爬取，改为 `"0 23 * * *"`（前一天 UTC 23:00）。
