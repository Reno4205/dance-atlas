# Dance Atlas · 街头、俱乐部与拉丁舞蹈谱系博物馆

一座面向舞者与音乐爱好者的开源、零后端静态交互博物馆，系统梳理街头（Street）、俱乐部（Club）与拉丁/非裔加勒比（Latin / Afro-Caribbean）舞种的百年谱系、音乐节奏与跨舞种「动作 DNA」。

> **Dance Atlas** is an open-source, fully static interactive museum mapping the lineage, musical rhythms, and cross-style "Move DNA" of street, club, and Latin/Afro-Caribbean dances.

## 核心特性

- **时间 × 谱系双轴图谱**：以 YAML 驱动舞种节点、音乐时间轴与多类型关系连线（`lineage` / `move_dna` / `venue_overlap` / `contrast` / `terminology`）。
- **动作 DNA 对比**：从入门视角与资深舞者视角拆解同一动作机制在不同舞种中的重音、发力与乐感差异。
- **导览路线（Trails）**：面向零基础、跨舞种舞者与老炮的策展路线，含小挑战与印章。
- **严格数据校验**：通过 Zod Schema 与引用完整性校验保证开源协作质量。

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

本项目构建产物为纯静态文件（`dist/`），可直接免费托管到：

- **Cloudflare Pages**
  - Build command: `npm run build`
  - Build output directory: `dist`
- **Tencent Cloud EdgeOne Pages**
  - 构建命令：`npm run build`
  - 输出目录：`dist`

## 参与贡献

欢迎没有编程背景的舞者、老师和研究员直接编辑 `data/` 下的 YAML 文件参与共创！详见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

## 开源协议

- 代码部分：[MIT License](./LICENSE)
- 数据部分（`data/`）：[CC BY-SA 4.0](./DATA-LICENSE)
