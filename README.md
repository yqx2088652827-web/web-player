# 🎬 小轩影院

> 一个自托管的个人家庭影院 Web 播放器 —— 把本地硬盘和 NAS 里的视频，变成一个用浏览器就能打开的私人影视库。

![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A518-339933?logo=node.js&logoColor=white)
![Vue 3](https://img.shields.io/badge/Vue-3-42b883?logo=vue.js&logoColor=white)
![SQLite](https://img.shields.io/badge/Database-SQLite-003b57?logo=sqlite&logoColor=white)
![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)

## ✨ 功能特性

| 功能 | 说明 |
|------|------|
| 📁 文件夹浏览 | 按真实目录结构浏览视频，支持任意层级嵌套 |
| 🎞️ 视频播放 | B 站风格播放页，支持倍速、音量记忆、断点续播、章节跳转 |
| 📋 播放列表 | 手动加入队列，播完自动续播下一集 |
| ⭐ 收藏 | 一键收藏喜欢的视频，随时回看 |
| 🕘 最近观看 | 记录观看进度，接着上次的位置继续 |
| 🔍 全局搜索 | 按文件名、标题、简介快速检索 |
| 📊 多列排序 | 支持按名称、大小、时长、入库时间排序 |
| 🖼️ 视频缩略图 | 基于 ffmpeg 自动截取预览图 |
| 🏷️ 元数据刮削 | 通过 TMDB 获取海报、简介、评分等信息（可选） |
| 🎨 主题切换 | 深色 / 浅色 / 跟随系统三种模式 |
| 🖥️ NAS / SMB | 支持挂载 SMB 网络共享目录 |
| 📦 零配置数据库 | 内置 SQLite（sql.js），无需单独安装数据库 |
| 🔒 流式播放 | 基于 HTTP Range 请求，大文件边下边播 |

## 🧱 技术栈

- **前端**：Vue 3 + Vite + Vue Router + Pinia + ArtPlayer
- **后端**：Node.js + Express
- **数据库**：SQLite（sql.js，纯 JS，无需编译）
- **媒体处理**：ffprobe（元数据）、ffmpeg（缩略图）
- **视频流**：HTTP Range Requests
- **刮削**：TMDB API

## 🚀 快速开始

### 环境要求

- [Node.js](https://nodejs.org/) **v18 及以上**
- [ffmpeg](https://ffmpeg.org/download.html)（可选，用于缩略图和媒体信息提取）
  - Windows 用户需将 `ffmpeg` / `ffprobe` 加入 `PATH`

### 1. 克隆项目

```bash
git clone https://github.com/yqx2088652827-web/web-player.git
cd web-player
```

### 2. 安装依赖

```bash
# 后端
cd server
npm install

# 前端
cd ../client
npm install
```

### 3. 配置服务

复制并编辑 `server/.env`（可参考 `server/.env.example`）：

```env
# 服务端口
PORT=3456

# TMDB API Key（可选，用于刮削海报和简介）
# 免费申请：https://www.themoviedb.org/settings/api
TMDB_API_KEY=

# 默认扫描目录，多个目录用英文逗号分隔
SCAN_DIRS=D:/Videos,E:/Movies

# 数据库路径（相对 server 目录）
DB_PATH=./data/media.db
```

### 4. 构建前端

```bash
cd client
npm run build
```

### 5. 启动

```bash
cd ../server
npm start
```

打开浏览器访问 **http://localhost:3456** 即可。

> 前端开发模式：在 `client` 目录运行 `npm run dev`，访问 http://localhost:3457。
> Vite 已配置 `/api` 代理到后端 `http://localhost:3456`。

## 🪟 Windows 一键脚本

项目附带多个 Windows 辅助脚本，双击即可使用：

| 文件 | 说明 |
|------|------|
| `小轩影院管理器.exe` | 图形化管理器：启动 / 重启 / 停止 / 状态监控 |
| `启动小轩影院.bat` | 轻量级命令行管理入口 |
| `start.bat` | 一键启动后端并打开浏览器 |
| `restart.bat` | 重启后端服务 |
| `stop.bat` | 停止后端服务 |

## 📚 使用流程

1. 启动服务后打开 **设置** 页面；
2. 在 **扫描目录** 中添加本地视频文件夹或 SMB 网络目录；
3. 点击 **扫描媒体库**，后台会自动：
   - 递归查找所有视频文件（mp4 / mkv / avi / mov / wmv / flv / webm / ts / m2ts / iso / m4v / rmvb）；
   - 使用 ffprobe 提取时长、分辨率、帧率、编码等信息；
   - 生成视频缩略图；
4. 回到首页，开始浏览和播放。

> 默认只收录大于 30 MB 的文件，并自动跳过文件名中包含 sample、trailer、extra、featurette、clip 的片段。

## ⚙️ 配置项

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `PORT` | `3456` | 后端服务端口 |
| `TMDB_API_KEY` | 空 | TMDB API Key，留空则不启用刮削 |
| `SCAN_DIRS` | 空 | 启动时自动扫描的目录，逗号分隔 |
| `SMB_HOST` | 空 | SMB 服务器地址 |
| `SMB_SHARE` | 空 | SMB 共享名 |
| `SMB_USERNAME` | 空 | SMB 用户名 |
| `SMB_PASSWORD` | 空 | SMB 密码 |
| `DB_PATH` | `./data/media.db` | SQLite 数据库文件路径 |

## 📂 项目结构

```
web-player/
├── server/                      # 后端服务
│   ├── src/
│   │   ├── index.js             # Express 入口（API + 静态前端）
│   │   ├── config.js            # 配置读取
│   │   ├── db/                  # SQLite 初始化与封装
│   │   ├── middleware/          # 错误处理中间件
│   │   ├── routes/              # API 路由
│   │   │   ├── videos.js        # 视频列表 / 流式播放 / 进度
│   │   │   ├── browse.js        # 文件夹浏览
│   │   │   ├── sources.js       # 扫描源管理
│   │   │   ├── scan.js          # 媒体库扫描
│   │   │   ├── search.js        # 搜索
│   │   │   ├── favorites.js     # 收藏
│   │   │   ├── playlist.js      # 播放列表
│   │   │   ├── chapters.js      # 章节
│   │   │   ├── scrape.js        # TMDB 刮削
│   │   │   ├── metadata.js      # 元数据扫描
│   │   │   ├── settings.js      # 设置
│   │   │   └── background.js    # 背景壁纸
│   │   ├── services/
│   │   │   ├── scanner.js       # 文件扫描器
│   │   │   ├── metadataScanner.js # 元数据扫描
│   │   │   ├── thumbnail.js     # 缩略图生成
│   │   │   ├── scraper.js       # TMDB 刮削
│   │   │   ├── recommender.js   # 推荐算法
│   │   │   └── smb.js           # SMB 挂载
│   │   └── scripts/
│   │       └── scan-cli.js      # 命令行扫描工具
│   ├── data/                    # 数据库与缩略图（运行时生成，不入库）
│   ├── .env.example             # 环境变量示例
│   └── package.json
├── client/                      # 前端
│   ├── src/
│   │   ├── api/                 # Axios API 封装
│   │   ├── components/          # 视频卡片、侧边栏等组件
│   │   ├── composables/         # 组合式函数（主题等）
│   │   ├── router/              # 路由
│   │   ├── stores/              # Pinia 状态
│   │   ├── styles/              # 全局样式
│   │   └── views/               # 页面：首页/浏览/搜索/播放/设置等
│   ├── public/
│   ├── vite.config.js
│   └── package.json
├── background/                  # 内置壁纸素材
├── app.ico / app_icon.png       # 应用图标
├── start.bat / stop.bat / restart.bat
├── 小轩影院管理器.exe
└── README.md
```

## 🔌 API 一览

所有接口以 `/api` 为前缀，例如：

| 路径 | 说明 |
|------|------|
| `GET /api/health` | 健康检查 |
| `GET /api/videos` | 视频列表 |
| `GET /api/videos/:id/stream` | 视频流（支持 Range） |
| `GET /api/browse` | 浏览目录 |
| `GET /api/search?q=` | 搜索 |
| `GET /api/favorites` | 收藏列表 |
| `GET /api/playlist` | 播放列表 |
| `GET /api/chapters/:id` | 章节信息 |
| `POST /api/scan` | 触发媒体库扫描 |
| `GET /api/settings` | 读取设置 |

## ❓ 常见问题

**播放页面没有画面 / 无法拖动进度条？**
确认视频编码能被浏览器直接解码（推荐 H.264 + AAC 的 MP4）。MKV 等容器受浏览器支持限制，必要时可先转码。

**没有缩略图？**
检查 `ffmpeg` 是否已安装并在 `PATH` 中，可在终端执行 `ffmpeg -version` 验证。

**端口被占用？**
修改 `server/.env` 中的 `PORT`，同时调整 `client/vite.config.js` 的代理地址（仅开发模式需要）。

**扫描不到视频？**
确认目录有读取权限；文件需大于 30 MB，且扩展名在支持列表中；文件名包含 `sample`、`trailer` 等关键词的会被跳过。

**数据库和缩略图存在哪里？**
默认位于 `server/data/`，该目录不会提交到 Git。

## 📄 License

[Apache License 2.0](LICENSE) © 2026 yqx2088652827-web

---

如果这个项目对你有帮助，欢迎点一个 ⭐ Star！
