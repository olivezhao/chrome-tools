# Chrome 工具集合

一套实用的 Chrome 浏览器扩展工具包。

## 🔒 安全与隐私

### 隐私保护
- **零数据收集**：不收集任何用户浏览数据或个人信息
- **本地存储**：API密钥等敏感信息仅存储在浏览器本地
- **透明访问**：所有网络请求均有明确目的，用户可随时查看

### 安全特性
- 严格的Content Security Policy (CSP)
- 使用Web Crypto API进行安全随机数生成
- DOMPurify XSS防护
- 最小权限原则

### 安全报告
发现安全问题？请查看 [SECURITY.md](./SECURITY.md) 了解如何报告。

---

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
4. 点击扩展图标进入设置页，配置 AI API 密钥（见下方说明）

### 🛠️ AI 服务配置指南

扩展支持多种 AI 服务提供商，你需要获取对应的 API 密钥：

#### 1. DeepSeek（推荐）
- **官网**：[https://www.deepseek.com/](https://www.deepseek.com/)
- **API文档**：[https://platform.deepseek.com/docs](https://platform.deepseek.com/docs)
- **获取密钥**：登录控制台 → API Keys → 创建新密钥
- **模型推荐**：`deepseek-chat` 或 `deepseek-reasoner`

#### 2. 通义千问（阿里云百炼）
- **官网**：[https://tongyi.aliyun.com/](https://tongyi.aliyun.com/)
- **API文档**：[https://help.aliyun.com/zh/dashscope/developer-reference](https://help.aliyun.com/zh/dashscope/developer-reference)
- **获取密钥**：阿里云控制台 → 百炼平台 → API-KEY管理
- **模型推荐**：`qwen-plus`、`qwen-turbo` 或 `qwen-max`

#### 3. OpenAI / GPT
- **官网**：[https://platform.openai.com/](https://platform.openai.com/)
- **API文档**：[https://platform.openai.com/docs](https://platform.openai.com/docs)
- **获取密钥**：登录账户 → API Keys → Create new secret key
- **模型推荐**：`gpt-4o-mini` 或 `gpt-4o`

#### 4. 自定义端点
支持任何兼容 OpenAI API 格式的第三方服务：
- 填写完整的 API 端点 URL
- 提供对应的模型名称
- 确保服务支持流式响应（streaming）

### ⚙️ 配置步骤

1. 点击浏览器扩展图标
2. 点击右上角齿轮图标进入设置页
3. 选择 AI 服务提供商
4. 填写 API 端点和密钥
5. 保存设置
6. 在 B站视频页点击「AI摘要」按钮开始使用

> 💡 **提示**：API 密钥仅存储在本地浏览器中，不会上传到任何服务器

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