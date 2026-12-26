# 校园电脑管家

面向高校宿舍场景的学生电脑故障问诊与维修协同平台。

项目的核心不是做更多功能，而是解决一条真实业务链：学生用日常语言说明问题，AI 帮助判断能否自行解决；需要维修时只提交一次，维修员看到完整记录，学生确认解决后才算完成，管理员直接看到真实处理情况。

## 赛事与团队

- 赛事：第九届传智杯全国大学生数智创新与 AI 应用大赛 · AI WEB 网页开发挑战赛
- 作品名称：校园电脑管家
- 团队：信息工程学院 / WAB（Web Aid Buddy）
- 成员：李永浩、许智宽、刘育贤
- 代码仓库：[https://github.com/rzdx-lyh/campus-computer-care](https://github.com/rzdx-lyh/campus-computer-care)

## 服务对象

- 学生：不懂专业术语，希望先知道问题能否自行解决；需要维修时不想重复描述。
- 维修员：出发前需要完整背景，现场不想重复询问，也不愿额外上传一份统计。
- 管理员：需要看到待接单积压、超时工单、维修进展和高频问题。

## 唯一主流程

```text
学生描述问题
  → AI 多轮追问并展示知识依据
  → 学生自行处理，或一键转为维修工单
  → 维修员接单并记录维修过程
  → 学生确认已解决，或反馈未解决并重新打开
  → 学生评价
  → 管理员实时看到同一份工单数据
```

## 技术架构

项目采用 Next.js App Router 前后端一体化架构：浏览器负责页面交互，Next.js Route Handler 负责服务端鉴权、诊断编排和共享工单；AI、CloudBase 和业务数据均通过服务端接口衔接。

| 层次 | 技术 | 主要职责 |
| --- | --- | --- |
| 前端界面 | Next.js 15、React 19、TypeScript、Tailwind CSS | 学生、维修员、管理员页面与响应式交互 |
| 身份认证 | CloudBase Web SDK + 服务端 token introspection | 邮箱密码/验证码登录、注册、找回密码与服务端角色映射 |
| AI 诊断 | OpenAI SDK、DeepSeek 兼容接口、本地知识库、轻量向量 RAG | 多轮问诊、证据召回、结构化诊断与降级兜底 |
| 业务服务 | Next.js Route Handlers | 工单读写、状态流转、维修建议与权限校验 |
| 数据存储 | 服务端 `data/tickets.json`、CloudBase 用户身份 | 三个角色共享同一份工单及状态时间线 |
| 离线能力 | PWA、Service Worker、离线兜底页 | 弱网/离线时保留知识入口和基础页面访问 |
| 质量保障 | Node Test Runner、tsx、GitHub Actions | 类型检查、自动化测试和生产构建 |

核心数据流如下：

```text
浏览器页面
  ├─→ /api/auth/session   → CloudBase introspection / user.me → 服务端角色
  ├─→ /api/diagnose       → 本地知识 / 轻量 RAG / DeepSeek → 结构化诊断
  ├─→ /api/tickets        → 服务端工单文件 → 学生 / 维修员 / 管理员共享
  └─→ /api/repair-advice  → 维修员按需获取 AI 维修建议
```

## 项目结构

```text
src/app/                 页面路由、布局与服务端 API
src/components/          可复用界面组件与导航
src/lib/                 类型、CloudBase 鉴权、工单存储、RAG 与业务规则
knowledge-base/          25 条本地故障知识与知识库说明
public/                  PWA 图标、Service Worker 与离线兜底页
tests/                   核心规则、向量检索与 CloudBase 鉴权测试
docs/                    技术文档、产品定义、审查与演示材料
scripts/                 本地启动、录屏与配音等辅助脚本
```

## 当前核心功能

### 学生

- 用自然语言描述电脑故障，AI 最多追问关键条件；
- 展示本地知识库来源、匹配程度、风险等级和安全排查步骤；
- 可选用浏览器能够读取的设备信息补充问诊上下文；
- 用诊断结果一键预填工单，完整问诊记录作为结构化快照保存；
- 查看自己的工单、维修员、维修记录和进度；
- 维修员提交结果后，由学生确认解决或重新打开；
- 确认完成后进行 1—5 星评价。

### 维修员

- 登录后查看服务端共享的待接单队列；
- 接单后看到学生姓名、联系方式、宿舍、预约时间、故障描述和 AI 问诊记录；
- 保存维修过程，必要时使用 AI 维修建议；
- 填写有效维修记录后提交学生确认；
- 不需要把统计或明细二次上传给管理员。

### 管理员

- 直接读取服务端工单，不再依赖维修员手工上传快照；
- 查看看板中的待接单、维修中、超时、完成率和学生评价；
- 查看固定分类的高频故障与需要优先跟进的工单；
- 按 30 秒周期刷新，并导出当前真实工单 CSV；
- 演示工单不进入管理指标，避免污染真实统计。

## 两个主要亮点

1. **诊断即工单**：把不专业的口语描述、关键追问、可能原因、安全建议和知识依据转成维修员可以直接理解的结构化记录，而不是只得到一段聊天回答。
2. **一次采集、三方复用**：学生只提交一次，维修员直接使用，管理员自动看到同一份状态变化；学生还要确认结果，系统不会由维修员单方面把工单结束。

## 不强行塞进主流程的功能

以下能力不作为每次报修的必经步骤，但原有页面和导航入口继续保留：

- 根据浏览器配置给出的“综合健康分”；
- 数字人、演示视频录制和固定页脚在线状态；
- 维修员手工上传后台统计；
- AI 管理洞察；
- 知识图谱和维修员特供资料库作为独立学习页面保留。

这些能力并非全部没有意义，但在 MVP 中不能直接改善“减少重复沟通、让工单真实流转”的核心目标，因此不放在首页和主流程里。

完整产品基线见 [产品定义与整改](docs/产品定义与整改.md)。

## 数据与状态

工单统一保存在服务端 `data/tickets.json`，首次启动会自动建立演示工单：

```text
pending               待接单
repairing             维修中
pending_confirmation  待学生确认
completed             学生已确认完成
```

学生、维修员和管理员统一使用 CloudBase Web 认证。学生身份绑定 CloudBase `uid`，换设备重新登录后可以找回自己的工单；API 只接受通过 CloudBase introspection 校验的 access token，客户端提交的 `studentId` 和角色不会被信任。

## 环境配置

运行环境要求：Node.js 20 或更新版本（CI 使用 Node.js 22），npm 10+。依赖清单由根目录 `package.json` 与 `package-lock.json` 固定；环境变量模板为 [.env.example](.env.example)。

首次运行复制模板：

```bash
copy .env.example .env.local
```

AI 问诊配置（未配置时自动使用本地知识库降级通道）：

```text
DEEPSEEK_API_KEY=你的服务端密钥
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-flash
DEEPSEEK_WEB_SEARCH=false
```

CloudBase 登录配置：

```text
NEXT_PUBLIC_CLOUDBASE_ENV_ID=你的环境ID
NEXT_PUBLIC_CLOUDBASE_REGION=ap-shanghai
NEXT_PUBLIC_CLOUDBASE_PUBLISHABLE_KEY=你的publishable key
CLOUDBASE_ADMIN_EMAILS=管理员邮箱
CLOUDBASE_TECHNICIAN_EMAILS=维修员邮箱
CLOUDBASE_ADMIN_USERNAMES=admin
CLOUDBASE_TECHNICIAN_USERNAMES=tech
```

`.env.local` 已被 `.gitignore` 排除，API Key、CloudBase 密钥和真实个人信息不得提交到仓库。邮箱验证码登录、密码登录、邮箱验证码注册和找回密码均已接入；未命中工作人员白名单的已登录账号一律视为学生，角色映射只在服务端完成。白名单只负责分配角色，不会自动创建账号，维修员和管理员需要先注册账号，再把对应邮箱/用户名写入白名单。

## 安装与运行

```bash
npm ci
npm run dev
```

浏览器打开 `http://localhost:3000/login`。生产模式：

```bash
npm run typecheck
npm test
npm run build
npm start -- -p 3000
```

## 测试与构建

- `npm run typecheck`：TypeScript 严格类型检查；
- `npm test`：Node Test Runner 执行知识召回、向量检索、诊断草稿、校园规则、CSV 和 CloudBase 鉴权测试；
- `npm run build`：Next.js 生产构建；
- GitHub Actions 在 `main` 分支推送和 Pull Request 时自动执行以上三步。

## 部署说明

- 可部署到 Vercel 或任意支持 Next.js / Node.js 的平台，平台环境变量中填写 `.env.example` 对应配置；
- PWA 需要 HTTPS 或 `localhost`；
- `/api/tickets` 默认写入 `data/tickets.json`，单机演示和评审可使用；生产部署应挂载持久化磁盘或替换为数据库；
- CloudBase 中的工作人员账号先注册，再由服务端邮箱/用户名白名单分配角色。

## 账号与角色

| 角色 | 登录方式 | 角色来源 | 用途 |
| --- | --- | --- | --- |
| 学生 | 邮箱验证码或邮箱密码 | 默认角色 | 描述问题、查看并确认自己的工单 |
| 维修员 | 统一登录页 | `CLOUDBASE_TECHNICIAN_*` 白名单 | 接单、记录维修过程、提交学生确认 |
| 管理员 | 统一登录页 | `CLOUDBASE_ADMIN_*` 白名单 | 查看实时管理数据 |

不要在无人值守环境启用匿名登录；本项目保持 CloudBase 匿名登录关闭。

## 页面与主要接口

| 页面 | 作用 |
| --- | --- |
| `/` | 学生单一入口与主流程说明 |
| `/diagnosis` | AI 多轮问诊 |
| `/checkup` | 可选的浏览器设备信息补充 |
| `/tickets/new` | 一键带入问诊结果并提交工单 |
| `/tickets` | 学生自己的工单或工作人员的全部工单 |
| `/technician` | 维修工作台 |
| `/admin` | 基于真实工单的管理看板 |
| `/login` | 三类角色统一登录、注册与找回密码 |

| API | 作用 |
| --- | --- |
| `POST /api/tickets` | 创建共享工单 |
| `GET /api/tickets` | 按学生身份或工作人员权限读取工单 |
| `PATCH /api/tickets` | 接单、保存记录、提交确认、确认、退回与评价 |
| `POST /api/diagnose` | 多轮问诊与结构化诊断 |
| `POST /api/repair-advice` | 维修员按需获取 AI 维修建议 |
| `GET /api/auth/session` | 校验 CloudBase access token 并返回服务端角色 |

## 当前边界

- 已接入 CloudBase Web 认证，但尚未接入学校统一身份认证；工作人员名单仍由服务端环境变量维护；
- 服务端工单使用本地 JSON 文件，适合赛事演示和单机部署，生产应替换为数据库；
- AI 建议只作辅助，涉及拆机、进液、冒烟或数据风险时必须转向专业维修人员。

## 文档与材料

- [提交材料说明](SUBMISSION.md)
- 作品介绍文档：[Word 可编辑版（含自动目录与大纲）](docs/作品介绍文档.docx) / [PDF 版](docs/作品介绍文档.pdf)
- [技术文档 PDF（16 页）](docs/技术文档.pdf) 与 [技术文档 Markdown](docs/技术文档.md)
- [产品定义与整改](docs/产品定义与整改.md)
- [交互审查与整改记录](docs/交互审查与整改记录.md)
- [全屏实机录屏解说文本](docs/66-全屏实机录屏解说文本-校园电脑管家.md)

## License

项目代码采用 MIT License，见根目录 `LICENSE`。
