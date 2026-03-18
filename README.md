# Chrome 工具集合

一套实用的 Chrome 浏览器扩展工具包。

## 插件列表

### 🎬 [B站AI摘要](./bilibili-ai-summary)
在 B站视频页面一键生成 AI 内容摘要。

**功能特性**：
- 注入「AI摘要」按钮到视频工具栏
- 自动获取视频信息和字幕（支持 wbi 签名）
- 调用 AI 生成结构化摘要（支持 DeepSeek、通义千问、OpenAI）
- 流式显示结果，支持 Markdown 渲染
- 无字幕视频智能降级处理

**技术栈**：
- Chrome Extension Manifest V3
- 原生 JavaScript (ES Modules)
- Markdown 渲染：marked.js
- XSS 防护：DOMPurify

**安装方式**：
1. 克隆仓库
2. Chrome 扩展管理页开启开发者模式
3. 加载已解压的扩展程序 → 选择 `bilibili-ai-summary` 目录
4. 在设置页配置 AI API Key

---

## 开发指南

### 项目结构
```
chrome-tools/
├── bilibili-ai-summary/     # B站AI摘要插件
│   ├── manifest.json        # 扩展配置
│   ├── src/
│   │   ├── background/      # Service Worker
│   │   ├── content/         # Content Script
│   │   ├── lib/             # 业务库
│   │   ├── options/         # 设置页
│   │   └── sidepanel/       # 侧边栏面板
│   ├── assets/              # 图标资源
│   └── lib/                 # 第三方库
└── README.md
```

### 添加新插件
1. 在根目录创建插件子目录
2. 按照 Chrome Extension 规范编写代码
3. 更新本 README 添加插件介绍

### 贡献流程
1. Fork 仓库
2. 创建功能分支 (`git checkout -b feature/new-plugin`)
3. 提交更改 (`git commit -m 'Add new plugin'`)
4. 推送分支 (`git push origin feature/new-plugin`)
5. 创建 Pull Request

## License
MIT