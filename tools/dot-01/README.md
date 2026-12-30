# DOT-01 · 离线试卷页序检查

给定一份清单，按项目检查 PDF、JPG、PNG，记录每页从哪里来、转了多少度、排在第几页。只为有完整证据的项目生成阅读副本。所有原件以只读方式打开，不根据文件名或传入顺序猜页码，不补页，不去水印。真实材料由获授权的 Codex 在本机处理。**输入、输出目录和运行日志均留在本机，不提交到 Git。**

## 运行准备

使用已有的可信 Python 3.12 环境。以下命令在 `tools/dot-01` 中执行，`python` 指该环境的解释器。

```powershell
python -B -c "import PIL, pypdf, pypdfium2, reportlab"
```

可先用 `python -B check.py --help` 查看参数。若处理时提示 `missing_dependencies`，请先核对当前解释器。已具备依赖就直接测试。如需安装，仅在获批后从本地离线轮子目录安装 [已测版本](requirements.txt) 和配套依赖。将 `wheelhouse` 换成本机批准的离线目录。

```powershell
python -m pip install --no-index --only-binary=:all: --find-links wheelhouse -r requirements.txt
```

文字 PDF 由 PDFium 读取可见文字和渲染坐标。图片和纯扫描 PDF 在 Windows 上经系统自带 Windows PowerShell 5.1 调用 Windows.Media.Ocr。本机需已有匹配的 OCR 语言和字体，完整图像自测使用简体中文环境。工具不会安装语言包，也不访问外部识别服务。识别器不可用、其他系统或指定 `--no-ocr` 时，依赖 OCR 的页保留在报告中等待复核。

## 单命令自测

```powershell
python -B -m unittest -v selftest holdout
```

在各自的临时目录生成合成件并启动真实 CLI。主回归检查坏件隔离、路径限制、映射、文件内容和重跑。独立版面组另行生成纯图像 PDF、文字与图片混排、遮挡和混卷样例，并覆盖三页全排列。非 Windows 的图像检查只验证回退到人工复核。

## 从合成示例开始

首次运行以下两行。第一行创建新目录 `dot01-demo`，发现同名目录就停止。复跑仅执行第二行。

```powershell
python -B samples.py
python -B check.py --manifest dot01-demo/job.json --input dot01-demo/in --output dot01-demo/out
```

示例故意包含缺页，**预期退出码为 1**。打开 `dot01-demo/out/report.json`，`sort` 的三张原页分别对应输出第 3、2、1 页，阅读副本顺序为 1、2、3。`gap` 缺第 2 页，保留两条映射，不出副本。

## 处理指定批次

在批次的工作目录中调用可信工具，三个路径参数都相对当前工作目录。例如，清单 `job.json` 与输入目录 `in`、独立输出目录 `out` 同级。以下写法假设当前目录下有工具入口 `check.py`，实际使用时可把脚本名换成其位置。

```powershell
python -B check.py --manifest job.json --input in --output out
```

清单使用 UTF-8，可含 BOM。每个项目对应一份待检查试卷。

```json
{"batch":"demo","items":[{"id":"s1","files":["a.pdf","b.jpg"]}]}
```

- `batch`、`id` 使用 1 至 100 个字母、数字、下划线、连字符或点，首字符不能为点。同一清单内的项目编号须唯一。请使用不含个人信息的代号。
- `files` 为非空数组，仅相对 `--input` 指定文件。接受 `.pdf`、`.jpg`、`.png`，不区分扩展名大小写。允许普通子目录。不枚举输入目录，不追踪外部引用。
- 拒绝绝对路径、盘符、网络路径、`..`、链接、目录联接、硬链接和非常规文件。输入输出不得嵌套。输出应为空目录、新目录或本工具先前生成的结果目录。
- 一个坏文件会使所在项目变为 `error`。同项目其他可读文件和后续项目继续处理。若 PDF 页树可读但某页无法渲染，保留该页的物理序号。整份文件打不开时以 `errors[].fileIndex` 回指清单，无凭据时不虚构页数。

## 读取报告

标准输出只给出相对于 `--output` 的 `report` 位置、是否复用 `reused` 和三种状态的数量。退出码 0 表示全部可出副本，1 表示已生成报告且存在复核或错误，2 表示清单、参数或输出不可用。

| 文件 | 用途 |
| --- | --- |
| `report.json` | 每项含 batch、id、status、issues、errors、missingPages、readingPdf 和 pages。missingPages 为空数组代表核对后无缺号，null 表示无法判定。 |
| `page-map.json` | 按项目、文件和原页顺序列出全部可定位页，含状态和副本名称。重复页各占一行，未出卷时 outputPage 为 null。 |
| `reading-0001.pdf` 等 | 名称按清单位置编号，仅 ready 项生成。保留原 PDF 整页或完整图片，校正方向后按印刷页序排列。 |
| `.sources.json` | 私有版本信息，只存文件位置序号、字节数和时间属性，配合完整产物逐字节比较，不缓存题面或 OCR 文本。 |

`itemIndex`、`fileIndex`、`sourcePage` 和 `outputPage` 从 1 起。每页的 `file` 是清单相对名，`printedPage` 和 `total` 是印刷页和总页数。`rotation` 是在 PDF 阅读器方向或图片 EXIF 显示方向之上仍需顺时针转动的角度。未知数字、方向、置信依据和无对应的输出页均用 null。

`confidence` 使用证据类别，`visible_text` 表示可见文字与墨迹位置吻合，`ocr_agreement` 表示本机 OCR 在两档缩放下读数一致。这些值没有统计概率含义。`edges` 为 `no_visible_cut`、`suspected_cut` 或 `unknown`。

## 放行和复核

- `ready` 需要编号完整且唯一、总数一致、方向明确、没有可见裁切和其他疑点。多页还需要可比对且一致的卷头。生成后重新打开 PDF，核对页数、比例及转正后的页面渲染。
- `review` 包括页码或方向未知、页码被遮挡、疑似跨卷、重页、缺页、几何比例不一、输出复验失败等。常用标志有 `printed_page_unknown`、`total_unknown`、`orientation_conflict`、`number_obscured`、`identity_unknown`、`possible_mixed_papers`、`duplicate_number`、`duplicate_image`、`missing_pages`、`possible_crop` 和 `output_unverified`。
- `error` 包括路径不合法、标识错误、损坏、加密或不支持的文件。按 `errors` 中的索引回查本机清单，不把原件、报告或题面粘贴到公开渠道。

相同页码和完全重复的图像分别标记为 `duplicate_number` 和 `duplicate_image`。有时重新编页会给重复内容印上不同页码。工具还会把转正后的非空正文缩略图逐像素比较，忽略页眉页脚并允许少量 JPEG 灰度差异。正文吻合且印刷页码不同时标记 `possible_duplicate_body`，保留全部原页映射，交人工核对。统一答题模板可能触发此提示，较大位移或重度压缩可能使重复内容无法判定。

页码证据取自转正后的页眉和页脚，支持「第 1 页 共 3 页」「共 3 页 第 1 页」「Page 1 of 3」及独立的「1 / 3」等。无总数、混合编号、仅文件名有页码时不推测。墨迹触边或显示框截短会提示复核。空白区被裁、同卷头的不同试卷、低清图的两次同错、手写和任意倾斜可能无法分辨。阅读副本供人工核对，入库决定由验收方作出。

## 重跑

首次报告在输出目录根部。每次重新分析，同一批次的来源版本信息和完整输出字节都相同时复用，旧结果不改动。变化时新增 `versions/000002/`、`versions/000003/` 等目录，按命令返回的 `report` 定位本次结果。文件时间属性变化也可能产生新版本。请保留整个输出目录，不要只移动报告。
