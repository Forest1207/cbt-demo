# cbt-demo — 认知重评课堂演示

> Cognitive Reframing Classroom Demo with Browser-Native MiniLM & DeepSeek Request Preview

这是一个面向课堂教学演示的**认知重评（Cognitive Reframing / CBT）**交互式前端应用。项目以纯静态网页形式构建，在浏览器本地通过 **ONNX Runtime Web** 运行 **MiniLM** 向量模型完成语义检索与提示词拼装，并支持 **DeepSeek API** 请求预览与实时重评生成。

## 在线演示

- **GitHub Pages**：<https://forest1207.github.io/cbt-demo/>

## 核心功能

- **浏览器端本地向量检索（MiniLM + ONNX Runtime Web）**
  - 无需搭建 Python 后端，模型权重与推理运行库以静态分片（`.bin` / `.wasm`）形式随页面加载，在浏览器内直接完成文本编码与余弦相似度检索。
  - 根据输入的「情境」与「自动化想法」，从内置案例库中检索最相似的参考重评示例（Top-5）。
- **课堂案例与自拟案例**
  - 内置多组「课堂案例」与「作者样例」（如考试成绩不理想、错过提交期限、与伴侣争吵、体重增加等），可一键切换对比。
  - 支持「自拟案例」模式，现场输入自定义情境与想法，实时查看检索结果与提示词变化。
- **DeepSeek 请求预览与实时生成**
  - 直观展示发送给大模型的完整请求体与 Prompt 结构，便于课堂讲解 RAG（检索增强生成）与认知重评提示词工程。
  - 集成 Cloudflare Turnstile 验证与托管代理接口，支持直接调用 DeepSeek Completion API 生成认知重评回应。
- **课堂演示友好界面**
  - 支持浅色 / 深色模式切换、全屏演示、侧边栏收起与展开，以及「来源与许可」说明面板。

## 目录结构

```text
cbt-demo/
├── index.html                    # 单页应用入口、内嵌案例数据集与许可声明
├── .nojekyll                      # 禁用 GitHub Pages Jekyll 处理
└── assets/
    ├── cbt-*.js                  # 应用主逻辑与交互界面脚本
    ├── ort-*.js                  # ONNX Runtime Web 运行库
    ├── wasm-*.bin                # WebAssembly 推理后端分片
    ├── minilm-*.bin              # MiniLM 模型权重分片
    └── workbench-*.css           # 界面样式表
```

## 本地运行

由于页面使用了 WebAssembly 与本地 `fetch` 加载模型分片，请通过任意静态 HTTP 服务器运行，**不要直接双击 `index.html`（`file://` 协议）打开**。

### 方式一：Python 内置服务器

```bash
git clone https://github.com/Forest1207/cbt-demo.git
cd cbt-demo
python -m http.server 8000
```

启动后在浏览器访问：<http://localhost:8000>

### 方式二：Node.js

```bash
npx serve .
```

## 许可与致谢

页面内置数据集与第三方组件的许可声明可在应用内「来源与许可」弹窗或 `index.html` 中查看，主要包括：

- **认知重评案例数据**：Attribution-NonCommercial-NoDerivatives 4.0 International (CC BY-NC-ND 4.0)
- **ONNX Runtime Web**：MIT License
- **Inter 字体**：The Inter Project Authors
