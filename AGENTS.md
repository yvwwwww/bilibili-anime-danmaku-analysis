# B站动漫弹幕分析 - 项目上下文

## 项目概览
B站动漫视频弹幕分析平台，爬取5部动漫视频信息及弹幕数据，进行情感分析、词频统计、弹幕频率曲线和热力图可视化，并通过 AI 深度解读用户兴趣焦点。

## 版本技术栈
- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4
- **Charts**: Recharts
- **Protobuf**: protobufjs (B站弹幕解码)
- **AI**: coze-coding-dev-sdk (LLM 兴趣分析)

## 目录结构
```
├── public/                 # 静态资源
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── fetch-data/route.ts  # B站数据爬取 API
│   │   │   └── analyze/route.ts     # AI 分析 API (SSE 流式)
│   │   ├── globals.css              # 全局样式 (暗色主题)
│   │   ├── layout.tsx               # 根布局
│   │   └── page.tsx                 # 主页面 (可视化仪表盘)
│   ├── components/ui/               # Shadcn UI 组件库
│   ├── lib/
│   │   ├── bilibili.ts              # B站 API 客户端 (搜索/视频信息/弹幕)
│   │   ├── analyzer.ts              # 文本分析 (情感分析/词频/热力图)
│   │   └── utils.ts                 # 通用工具函数
│   └── server.ts
├── DESIGN.md                         # 设计规范
├── AGENTS.md                         # 本文件
├── next.config.ts
├── package.json
└── tsconfig.json
```

## 核心功能模块

### 1. B站数据爬取 (`src/lib/bilibili.ts`)
- 搜索5部热门动漫视频 (进击的巨人/鬼灭之刃/间谍过家家/辉夜大小姐/芙莉莲)
- 获取视频详情 (播放量/点赞/弹幕/时长等)
- 通过 protobuf 解码弹幕分段数据 (每段约6分钟)
- 智能搜索排序: 优先长视频(>10min)、高弹幕量、动漫标签

### 2. 文本分析 (`src/lib/analyzer.ts`)
- 情感分析: 基于关键词的正面/负面/中性分类
- 中文分词: 基于规则的分词器 (2-4字词 + 停用词过滤)
- 词频统计: 全局 + 单视频维度的 Top50 高频词
- 弹幕频率: 按视频时间轴分段统计弹幕密度
- 热力图数据: 5视频 x 时间分段的弹幕密度矩阵

### 3. 可视化页面 (`src/app/page.tsx`)
- 视频卡片: 封面/标题/UP主/播放/点赞/弹幕
- 弹幕频率曲线: 多线图 (Recharts LineChart)
- 弹幕密度热力图: 自定义 Canvas 热力图
- 高频词汇: 横向柱状图 + 各视频词频对比
- 情感分析: 环形图 + 各视频情感比例条
- AI 兴趣分析: SSE 流式输出 + 规则兜底

### 4. AI 分析 API (`src/app/api/analyze/route.ts`)
- 优先使用 LLM (doubao-seed-2-0-mini) 生成深度分析
- LLM 不可用时自动降级为规则分析 (5维度: 核心兴趣/情感共鸣/互动行为/跨作品对比/亚文化特征)

## 包管理规范
仅允许使用 pnpm，严禁 npm 或 yarn。

## 开发规范
- TypeScript strict 模式
- 禁止隐式 any
- 所有函数参数必须标注类型
- Next.js: 使用 'use client' + useEffect/useState 处理动态内容
- 禁止在 JSX 中直接使用 typeof window / Date.now() / Math.random()

## API 接口

### GET /api/fetch-data
爬取B站动漫数据，返回:
- animeData: 5部视频信息 + 弹幕列表
- sentiment: 各视频情感分析结果
- wordFrequency: 各视频词频统计
- globalWordFrequency: 全局高频词
- danmakuFrequency: 各视频弹幕时间频率
- heatmap: 热力图数据矩阵

### POST /api/analyze
SSE 流式返回 AI 分析结果
- 请求体: danmakuSummary + videoTitles + sentiment + globalWordFrequency + danmakuFrequency + animeData
- 响应: SSE 格式 (data: {"content": "..."} / data: {"done": true})
