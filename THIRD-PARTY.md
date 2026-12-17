# 来源与许可

投屏核心移植自 [liyuhan7/dsh-phone-mirror](https://github.com/liyuhan7/dsh-phone-mirror/tree/ecbb61c)，保留原 MIT 许可。

## 第三方组件

本仓库的 MIT 许可只覆盖插件自身代码（`server/、web/、worker/`、`scripts/`）。以下第三方组件各自遵循其原始许可。

## scrcpy-server.jar

- 来源：[Genymobile/scrcpy](https://github.com/Genymobile/scrcpy) 的 release 产物 `scrcpy-server-<version>`
- 许可：Apache License 2.0
- 用途：在设备上执行，负责屏幕采集、H.264 编码与控制事件注入
- 本仓库随 `tools/scrcpy-server.jar` 分发该二进制文件，未做任何修改
- 许可全文：<https://www.apache.org/licenses/LICENSE-2.0>

未包含该二进制也可使用：把 `serverJar` 配置项指向任意同版本的 `scrcpy-server` 文件，或把 `tools/scrcpy-server.jar`
替换为你自己下载的版本。注意服务端版本必须与 `server/session.js` 中的 `SCRCPY_VERSION` 一致，否则服务端会拒绝启动。

## Android SDK Platform-Tools（`adb`）

- 来源：Google 官方发布地址，由 server/adb.js 在未找到 ADB 时下载
- 许可：Android SDK License（Google）
- 仓库**不**分发该目录，缓存位于用户数据目录。

## 控制协议

`server/protocol.js` 的字节布局与 `server/session.js` 的 socket 协议实现参考 scrcpy 的公开协议文档与源码，
属于对协议规范的独立实现，未复制其 C 源码。

## iOS 桥接子进程（`bridge/`）

- 依赖：[pymobiledevice3](https://github.com/doronz88/pymobiledevice3)（GPL-3.0-or-later）与 [PyAV](https://github.com/PyAV-Org/PyAV)（BSD-3-Clause）
- 许可：`bridge/ios_bridge.py` 作为独立子进程运行，遵循 GPL-3.0-or-later；Apple Developer Disk Image 不随仓库分发，由设备侧服务在首次连接时挂载。

iOS 依赖版本见 bridge/requirements.txt，独立环境可通过 ORCA_MIRROR_IOS_PYTHON 指定。

## React / React DOM / Scheduler

react

MIT License

Copyright (c) Facebook, Inc. and its affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

react-dom

MIT License

Copyright (c) Facebook, Inc. and its affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

scheduler

MIT License

Copyright (c) Facebook, Inc. and its affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
