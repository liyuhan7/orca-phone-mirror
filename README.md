<img src="assets/icon.svg" width="62" alt="Orca Phone Mirror">

# Orca Phone Mirror

[English](README.en.md)

在 Orca 工作区右侧查看和控制手机。点击状态栏的 **手机投屏**，插件启动本机服务，在内置浏览器中打开投屏页面。再次点击可定位已有页面。无需安装 DSH。

![Phone Mirror Cover](images/cover.webp)

## 界面预览

| 工作区右侧实时投屏 | 命令控制与插件设置 |
| :---: | :---: |
| ![实时投屏](images/mirror-workspace.png) | ![命令与设置](images/settings-commands.png) |

## 安装

### 通过 Orca CLI / GitHub 安装（推荐）

```bash
orca plugin install liyuhan7/orca-phone-mirror
```

也可以在 Orca 的 **Settings → Plugins** 中粘贴仓库地址 `https://github.com/liyuhan7/orca-phone-mirror` 或从 Orca 插件目录直接安装。

## 本地开发安装

1. 准备 Orca Desktop 1.4.312 或更高版本、Node.js 20+ 和可用的 Orca CLI。当前开发环境为 Windows。
2. 打开 **Settings → Plugins → Development → Add path**，选择包含 `orca-plugin.json` 的项目根目录。
3. 查看并确认本机 Worker 权限。插件以当前用户身份启动 Node、Orca CLI 和设备工具，申请的宿主能力为读取和管理自己的设置。
4. 点击状态栏的 **手机投屏**，或在命令面板执行 **手机投屏：打开投屏**。

页面资源已随项目提供。仅修改前端时需要重新构建。

## 连接设备

| 设备 | 首次连接 | 无线连接 |
| --- | --- | --- |
| Android | 用 USB 连接，开启 USB 调试并在手机上允许授权。选择设备，点击「连接」。音频转发需要 Android 11+。 | 用「转无线」切换到 ADB TCP/IP，或在 Android 11+ 的无线调试页面使用「配对」。请在可信网络中使用。 |
| iPhone / iPad | 沿用原引擎的 iOS 27+ 目标。开启开发者模式，在 Windows 安装 Apple Devices 或 iTunes，解锁并信任电脑。首次使用需 Python 3.11+ 和网络。 | 首次通过 USB 配对，随后在同一网络下尝试「转无线」或输入设备的 IPv4 地址。 |

Android 使用 scrcpy 或截图模式。未配置 ADB 时先查找本地工具，缺失时尝试从 Google 下载。iOS 使用独立 Python 进程，按 [固定版本](bridge/requirements.txt) 在用户数据目录准备虚拟环境。

## iPhone 键盘切换

点进投屏画面后用电脑键盘输入。支持空间姿态监测的设备从屏幕朝上平放变为倾斜握持时，插件会注销虚拟键盘，让 iOS 恢复当前输入框的软键盘。再次用电脑输入会重新注册。仅平移、在桌面上转动或暂停打字不会触发切换。

## 控制与设置

- 使用鼠标点击、拖动和滚动，点进画面后使用键盘。工具栏提供主页、任务、音量、旋转和全屏等操作，具体能力取决于设备。
- 切换工作区后，再次点击状态栏打开投屏。多个页面共享同一服务，旧页面暂停后可点击「在此接管」。
- 「断开设备」释放当前连接，「停止服务」退出后台服务。关闭最后一个活跃页面约一分钟后释放设备。插件退出时通过进程通信断开信号回收服务。
- 在插件设置中修改 ADB 路径、画面尺寸、帧率、码率、音频、iOS 地址、外观和自动连接。修改后执行「手机投屏：重启服务」。自动连接默认关闭。
- 诊断命令显示当前服务状态。遇到问题请查阅 [排查指南](docs/debugging.md)。

## 开发

```sh
npm ci
npm run build
npm test
npm run check
uv run --isolated --no-project --with-requirements bridge/requirements.txt python -B tests/ios-wireless.test.py
```

`worker/` 管理宿主命令和服务进程，`server/` 管理设备、会话和本机 HTTP 接口，`web/` 提供 React 页面，`bridge/` 包含 iOS 桥接程序。修改页面或解码引擎后重新生成 `web/app.js`。请勿将 node_modules 随插件分发。

本地测试覆盖服务、传输和控制逻辑。实际画面、声音、延迟与设备兼容性需要在目标手机上验证。

[MIT](LICENSE) · [第三方组件与许可](THIRD-PARTY.md)
