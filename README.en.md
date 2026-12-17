<img src="assets/icon.svg" width="62" alt="Orca Phone Mirror">

# Orca Phone Mirror

[简体中文](README.md)

Open your phone beside the editor in Orca Desktop. The status bar command starts a loopback service and opens a right split in the built-in browser. The project runs independently of DSH.

![Phone Mirror Cover](images/cover.webp)

## Preview

| Live Mirror Beside Workspace | Commands & Plugin Settings |
| :---: | :---: |
| ![Live Mirror](images/mirror-workspace.png) | ![Commands & Settings](images/settings-commands.png) |

## Install

```bash
orca plugin install liyuhan7/orca-phone-mirror
```

## Local setup

1. Install Orca Desktop 1.4.312 or later, Node.js 20+ and the Orca CLI. The development platform is Windows.
2. In **Settings → Plugins → Development → Add path**, select the folder containing `orca-plugin.json`.
3. Review the trusted worker grant. It runs Node, the Orca CLI and device utilities under your local account. Its host capability is limited to the plugin's own settings.
4. Click **手机投屏** in the status bar or run **手机投屏：打开投屏**. The controls are currently in Chinese.

The browser bundle ships with the project. A frontend build is only necessary after source changes.

## Devices

- **Android** — Enable USB debugging, authorize your computer, select the phone and click **连接**. The service looks for ADB and can download platform tools if missing. Android 11+ is required for audio forwarding and wireless debugging pairing. Use **转无线** for ADB TCP/IP on a trusted network.
- **iPhone and iPad** — The original engine targets iOS 27+. Enable Developer Mode, install Apple Devices or iTunes on Windows, and trust the computer over USB. Python 3.11+ and network access are required for initial setup. Dependencies are pinned in [requirements.txt](bridge/requirements.txt). Once paired, use **转无线** or enter an IPv4 address.

## iPhone keyboard handoff

When a supported phone tilts up from a face-up resting position, the plugin disconnects its virtual keyboard so iOS can show the software keyboard. Typing from the computer registers it again. Idle time, sliding and turning the phone on a flat surface do not trigger handoff.

## Controls

Click or drag on the screen. Focus the display to use the keyboard. The toolbar offers navigation, rotation, audio and full screen controls.

After switching workspaces, click the status bar again. Pages share a backend. Click **在此接管** on a paused page to reclaim control. **断开设备** releases the device. **停止服务** stops the service. An inactive device session expires after about a minute without an active page.

Configure resolution, frame rate, bitrate, ADB, audio, iOS wireless address, appearance and optional auto-connect in plugin settings. Restart the service to apply changes. Auto-connect is off by default. Windows data lives under `%LOCALAPPDATA%\OrcaPhoneMirror`.

## Development

```sh
npm ci
npm run build
npm test
npm run check
uv run --isolated --no-project --with-requirements bridge/requirements.txt python -B tests/ios-wireless.test.py
```

The worker manages Orca commands and the local process. The server owns device sessions. The React client and browser worker handle playback. Rebuild `web/app.js` after editing the client or engine. Exclude node_modules from distribution. Real-device video, sound and latency require hardware validation.

[MIT](LICENSE) · [Third-party notices](THIRD-PARTY.md)
