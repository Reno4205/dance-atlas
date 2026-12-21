# Dance Atlas · 街头、俱乐部与拉丁舞蹈谱系博物馆 (v0.8)

一座面向舞者、老师与音乐爱好者的开源、零后端静态交互式 3D 舞蹈谱系博物馆，系统梳理街头（Street）、俱乐部（Club）与拉丁/非裔加勒比（Latin / Afro-Caribbean）舞种的百年迁徙、音乐节奏与跨舞种「动作 DNA」。

> **Dance Atlas (v0.8)** is an open-source, zero-backend interactive 3D dance genealogy museum mapping the lineage, musical rhythms, and cross-style "Move DNA" of street, club, and Afro-Latin/Caribbean dances.

## v0.8 核心特性

- **离线 3D 地球仪**：基于 `globe.gl` + `world-atlas` + `us-atlas` 离线矢量底图，无需外部地图瓦片服务，国内/离线环境皆可顺畅渲染。
- **零重叠屏幕空间标签引擎**：动态计算投影坐标与碰撞避让，配合城市点击后的**放射状星图绽放（Radial Constellation Bloom）**，让密集文化枢纽清晰可读。
- **双向关系图谱**：支持 `City ↔ Style ↔ Music ↔ Pioneer ↔ Move DNA` 多维双向聚焦与跨洋脉络连线反查。
- **底部时间轴切片（1900–2025）**：支持累计演进 / ±8 年窗口切片与自动播放，直观观察全球舞池在不同年代的爆发与迁徙。
- **动作对照台（Move Lab）+ Web Audio 鼓点合成器**：6 组核心同源动作对照（初学者人话解读 / 资深舞者力学与音乐学解剖），内置浏览器端 Web Audio 律动节拍器实时试听。
- **策展导览与舞池护照**：2 条精选主题导览路线，完成小挑战即可盖章解锁并导出双语 **3:4 PNG** 时空舞池护照海报。
- **2D / 2.5D 谱系长卷与移动端适配**：桌面端可切换立体分层长卷，移动端提供卡片式浏览与底部原生风格导航栏；全站支持 **中 / EN 双语实时切换**。
- **三级证据标准 CI 校验**：通过 Zod Schema 与引用完整性校验，将关系边严格区分为 `documented`（史料实证）、`scholarly_framework`（学术理论框架）与 `comparative_note`（力学对照 · 非史料传承）。

## 数据规模（v0.8）

| 维度 | 规模与核验状态 |
| --- | --- |
| 舞种节点（Styles） | **57** 个核心舞种（含历史辨析与场馆背景） |
| 关键先驱（Pioneers） | **40/40** 多角色先驱（舞者 / 音乐人 / DJ / 文化推手），均配备本地已核验肖像 |
| 谱系脉络（Edges） | **73** 条关系连线（`lineage` / `influence` / `move_dna` / `venue_overlap` / `contrast` / `terminology`） |
| 视频档案（Archive Clips） | **57/57** 已核验视频（52 条 YouTube oEmbed + 45 条 Bilibili API 双源核验） |
| 动作对照（Move Lab） | **6** 组同源动作对照 + Web Audio 鼓点合成器 |
| 主题导览（Trails） | **2** 条策展路线 + 双语 3:4 PNG 舞池护照导出 |
| 文献来源（Sources） | **30** 项学术与口述史来源（含 E. Moncell Durden, *Beginning Hip-Hop Dance*, Human Kinetics, 2019, ISBN `978-1492544456`） |

## 项目结构

```text
dance-atlas/
├── data/                # 策展数据（YAML，CC BY-SA 4.0）
│   ├── families.yaml    # 舞种家族与配色
│   ├── lanes.yaml       # 谱系泳道定义
│   ├── music.yaml       # 音乐与节奏时间轴
│   ├── edges.yaml       # 节点关系边
│   ├── sources.yaml     # 文献与口述史来源
│   ├── styles/          # 各时代/谱系舞种节点（按文件合并）
│   ├── moves/           # 动作 DNA 条目（每文件一个对象）
│   └── trails/          # 导览路线（每文件一个对象）
├── scripts/
│   └── build-data.ts    # YAML 读取、Zod 校验、引用完整性检查并生成 JSON
├── src/
│   ├── audio/           # Web Audio 鼓点合成引擎
│   ├── components/      # GlobeAtlas、AboutModal 及按需懒加载次级视图
│   ├── i18n/            # 中 / EN 双语词条与数据叠加层
│   ├── types/atlas.ts   # TypeScript 数据模型
│   └── generated/       # 由 npm run validate 自动生成（已 gitignore）
└── .github/workflows/   # CI 自动校验与构建
```

## 本地运行

需要 Node.js >= 20：

```bash
npm install
npm run validate   # 校验 data/ 并生成 src/generated/atlas-data.json
npm run dev        # 启动本地开发服务器
npm run build      # 校验 + TypeScript 编译检查 + 生产构建
npm run preview    # 预览构建产物
```

## ¥0 静态部署

本项目构建产物为纯静态文件（`dist/`），可直接免费托管到以下任意平台：

- **Cloudflare Pages**
  - Build command: `npm run build`
  - Build output directory: `dist`
  - *中国大陆访问提示*：默认的 `*.pages.dev` 子域名在中国大陆可能访问不稳定或不可达，建议绑定**自有自定义域名**以获得稳定解析与访问体验。
- **Tencent Cloud EdgeOne Pages**
  - 构建命令：`npm run build`
  - 输出目录：`dist`
  - *中国大陆访问提示*：绑定自有自定义域名（境内节点需按规定完成 ICP 备案）可获得更低延迟与稳定直连体验；未绑定自定义域名时请以平台默认分配域名的实际连通性为准。
- **Alibaba Cloud ESA Pages**
  - 构建命令：`npm run build`
  - 输出目录：`dist`
  - *中国大陆访问提示*：同样建议绑定自有自定义域名（使用中国大陆边缘节点需完成 ICP 备案），海外区域可直接通过边缘节点高速分发。

## 版权署名与撤图说明（Non-Commercial Educational Archive）

Dance Atlas 为**非商业性开源教育文化档案**：

- **先驱肖像**：来源包括 Wikimedia Commons / Wikipedia 开放档案及经核验的教学向 YouTube 视频帧，均保留来源署名信息。
- **视频片段**：统一通过 Bilibili / YouTube 官方播放器内嵌播放，不重新托管受版权保护的视频文件。
- **撤图与勘误通道**：如权利人认为任何图片、视频链接或史料描述存在署名偏差或版权疑虑，请通过 [GitHub Issues](https://github.com/reno-dance-atlas/dance-atlas/issues/new) 联系，我们将在核实后第一时间移除或替换。

## 参与贡献

欢迎没有编程背景的舞者、老师和研究员直接编辑 `data/` 下的 YAML 文件参与共创！详见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

## 开源协议

- 代码部分：[MIT License](./LICENSE)
- 数据部分（`data/`）：[CC BY-SA 4.0](./DATA-LICENSE)
