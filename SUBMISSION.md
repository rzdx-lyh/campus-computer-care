# 校园电脑管家 · 提交材料说明

- 赛事：第九届传智杯全国大学生数智创新与 AI 应用大赛 · AI WEB 网页开发挑战赛
- 团队：WAB（Web Aid Buddy）
- 成员：李永浩、许智宽、刘育贤
- 代码仓库：<https://github.com/rzdx-lyh/campus-computer-care>（Public）

## 材料对应关系

| 提交要求 | 对应内容 |
| --- | --- |
| GitHub/Gitee 公开或可评审 | GitHub 公开仓库 `rzdx-lyh/campus-computer-care` |
| 代码结构清晰、包含有效注释、遵循主流规范 | `src/app`、`src/components`、`src/lib` 分层；TypeScript 严格模式 |
| README 包含项目介绍、技术架构、安装运行、团队信息 | 根目录 `README.md` |
| 保留完整 Git 提交历史 | 仓库保留从项目初始化到最终整改的完整提交链 |
| 环境配置说明、环境变量模板、依赖清单 | `.env.example`、`package.json`、`package-lock.json`、README 环境配置章节 |
| 技术文档 PDF，不超过 30 页 | `docs/技术文档.pdf`，最终版 16 页 |
| 项目概述、需求分析、系统架构设计、AI 技术方案、核心功能实现、测试与部署、总结与展望 | `docs/技术文档.pdf` 第 1—9 章 |
| AI 技术选型理由、集成方式、优化策略 | `docs/技术文档.pdf` 第 4 章 |
| 技术创新点与应用创新点 | `docs/技术文档.pdf` 第 8 章 |
| 作品介绍文档（Word 可编辑、自动目录、PDF） | `docs/作品介绍文档.docx`、`docs/作品介绍文档.pdf`（17 页，含 API 配置与导入步骤） |

## 最终校验

- `npm run typecheck`：通过
- `npm test`：21 条测试全部通过
- `npm run build`：Next.js 15.5.31 生产构建通过
- `npm audit`：0 个已知漏洞
- 技术文档 PDF：16 页（要求不超过 30 页）
- 作品介绍文档：Word 可编辑版 + PDF 17 页，含三级自动目录与 API 导入操作
- 最终演示视频：6 分 25 秒、1920×1080、30fps、配音版 MP4
