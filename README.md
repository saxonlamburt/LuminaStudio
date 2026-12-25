# 棱光影室 · Lumina Studio Pro

## Lumina Studio Pro 2.0 试用版

[下载 Android APK](https://github.com/saxonlamburt/LuminaStudio/raw/main/LuminaStudioPro-2.0.apk) · [下载完整源码 ZIP](https://github.com/saxonlamburt/LuminaStudio/raw/main/LuminaStudioPro-2.0-source.zip)

2.0 支持原图尺寸导出、曲线与直方图、局部蒙版、双指缩放、工程自动保存和批量调色。大图处理受设备内存限制。解压后请查看包内 README.md 了解构建步骤。

此处保留 2.0 原包，编辑器仍显示“轻颜工坊”。根目录网页与 android/ 保留棱光影室 1.0。安装前请备份作品，未验证覆盖安装。



## Android 试用版

[下载棱光影室 1.0 APK](./LuminaStudio-1.0.apk) · Android 7.0 及以上。导入前可选流畅模式（长边 1400 像素）或精修模式（长边最大 4096 像素）。建议保留原图。

安卓版源码位于 `android/`。安装 Python 3 和 cryptography 后，在该目录运行 `python package_app.py`，安装包会写入仓库根目录。首次构建会在用户主目录的 .lumina 下创建测试签名，使用不同签名无法覆盖安装。请勿提交私钥。

一款零外部依赖的纯原生 HTML5 Canvas 暗色系人像修图与美颜自拍 Web 应用。

<img src="icon.png" alt="Lumina 棱镜图标" width="96">

## 本次改进

- 新增棱镜 L 图标，适配工作台、浏览器标签和主屏幕书签。手机顶部工具栏可以左右滑动。
- 照片与示例独立管理撤销记录。切换照片前请先导出作品。历史快照共享未变化的像素层，最多保存 25 个状态，按约 80 MiB 像素与 LUT 缓冲预算回收旧记录，始终保留当前状态。
- Ctrl 或 Command 加 Z 撤销，加 Shift 重做。贴纸透明度和自定义 LUT 也可撤销。导入标题仅作为文本显示。
- 颗粒效果可重复，导出使用异步编码。工作台显示包含画框的像素尺寸。大图导入时长边缩至 1400 px，导出基于工作尺寸。请保留原片。
- 页面隐藏时关闭相机。照片在本地浏览器处理，刷新后不会恢复工程。

## 后续建议

摄影工作流优先增加原图分块导出与色彩空间管理，其次增加项目保存和局部放大。当前版本没有实现原尺寸无损工作流或自动人脸定位。

## 目录结构

```text
LuminaStudioPro/
├── index.html                  # 主入口页面（可直接双击在浏览器中打开）
├── css/
│   └── style.css               # 深海石板暗色工作台样式
├── js/
│   ├── lut-engine.js           # 标准 .cube 1D/3D LUT 解析与三线性插值引擎
│   ├── stickers.js             # 14 款纯矢量人像妆容贴纸库
│   └── app.js                  # 分层渲染、美颜、液化、美妆笔刷、自拍与导出引擎
├── luts/
│   ├── fuji_nc_classic.cube    # 富士 Classic Negative 17³ 3D LUT
│   ├── kodak_portra_400.cube   # 柯达 Portra 400 17³ 3D LUT
│   ├── teal_orange_cinema.cube # 冷调青橙电影 17³ 3D LUT
│   └── morandi_cream.cube      # 莫兰迪奶油灰 17³ 3D LUT
└── README.md                   # 使用与部署说明
```

## 核心功能

- **零依赖离线运行**：解压后直接双击 `index.html` 即可在 Chrome / Safari / Edge 中打开使用，内置高分辨率艺术人像示例画布。
- **风格滤镜 + 自定义 3D LUT**：内置 9 款人像风格滤镜与 4 款 3D LUT 预设，支持将 `luts/` 目录中的 `.cube` 文件（或任意标准 `.cube` 调色文件）直接拖入页面实时生效。
- **肤色感知美颜与液化微调**：支持保边磨皮、冷白提亮、红润气色、清晰锐化，以及交互式瘦脸推拉、大眼膨胀与局部收紧。
- **美妆笔刷与 14 款矢量妆容贴纸**：独立美妆层支持腮红、星河碎钻高光、修容、唇釉及美妆橡皮擦；14 款眼妆/脸颊矢量贴纸支持拖拽、缩放旋转、混合模式与翻转。
- **美学画框与高清导出**：支持拍立得、极简白边、电影宽幅、时尚杂志画框及胶片日期水印，导出 PNG / JPG。

## 部署到 GitHub Pages（随时在手机/电脑访问）

1. 确认 main 分支根目录包含 index.html。
2. 进入仓库 **Settings → Pages**，在 **Source** 选择 **Deploy from a branch**，分支选 `main`、目录选 `/ (root)`，点击 **Save**。
3. 等待 1~2 分钟即可通过 HTTPS 链接打开（开启 HTTPS 后手机和电脑浏览器均可正常调用「美颜自拍」摄像头）。
