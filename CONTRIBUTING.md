# 参与贡献 · Contributing to Dance Atlas

感谢你一起维护这座舞蹈谱系博物馆！**不需要会写代码**，只要你会编辑纯文本（YAML）并运行一条校验命令，就能补充舞种历史、修正动作解析、添加对比视频或设计导览路线。

## 你可以贡献什么？

1. **修正或补充舞种档案**：编辑 `data/styles/*.yaml`。
2. **添加或完善关系连线**：编辑 `data/edges.yaml`（如师承传承、动作同源、场地交集、对比辨析）。
3. **补充动作 DNA 对比**：编辑或新建 `data/moves/*.yaml`。
4. **新增导览路线**：新建 `data/trails/*.yaml`。
5. **补充权威来源**：编辑 `data/sources.yaml`（书籍、纪录片、口述史、文章）。

## 给非程序员的 YAML 编辑小贴士

- **缩进必须用空格**（通常是 2 个空格），不要用 Tab 键。
- 冒号 `:` 后面必须跟一个空格，例如 `title: Locking`。
- 如果文字里包含冒号、引号或特殊符号，请用双引号包起来：`note: "源于 1970s 洛杉矶"`。
- 列表项以 `- ` 开头（短横线加一个空格）。

### 最小校验流程

改完 YAML 后，在项目根目录执行：

```bash
npm run validate
```

- 如果看到 `✅ Dance Atlas data validation passed!`，说明格式、字段类型和引用 ID 全部正确。
- 如果报错，脚本会明确告诉你**哪个文件、哪个字段**出了问题（例如引用了不存在的 `styleId` 或 `sourceId`），按提示修正即可。

## 提交规范

- 涉及历史争议时，请填写 `controversy` 字段并用中立、尊重各社区的措辞说明不同说法。
- 尽量附上 `sourceIds`，指向 `data/sources.yaml` 中的参考来源。
- 提交 PR 前请确保 `npm run validate` 和 `npm run build` 都能通过（GitHub Actions 也会自动检查）。

提交至 `data/` 的内容默认遵循 [CC BY-SA 4.0](./DATA-LICENSE) 协议，代码部分遵循 [MIT License](./LICENSE)。
