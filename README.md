# Openterface Viewer

Control an [Openterface](https://openterface.com) Mini-KVM or KVM-Go from a browser tab. Nothing to install: video, audio, keyboard and mouse go straight between the page and the USB device using the Web Serial, WebHID and Media Capture APIs.

> [!NOTE]
> Openterface Viewer is a community project. It is supported by the Openterface developers but is not an official TechxArtisan product. The official desktop app is [Openterface_QT](https://github.com/TechxArtisanStudio/Openterface_QT).

> [!WARNING]
> This software is experimental. Expect rough edges between Openterface firmware versions.

## Using it

1. Open the viewer in a Chromium-based desktop browser (Chrome, Edge, Opera, Brave, Arc).
2. Plug in both USB cables and press **Connect**. Choose the Openterface in the serial port list, then allow camera access. The viewer works out whether it is a Mini-KVM or KVM-Go, picks the capture device and its audio input, and detects the controller's baud rate.
3. Optionally **Enable extras** (WebHID) to read the target's real resolution and HDMI status and, on the Mini-KVM, drive the USB host / target switch.
4. **Open viewer**, click the picture and start typing.

On later visits the viewer reopens everything the browser already granted and goes straight to the viewer. Unplugging and re-plugging a cable reconnects it on its own. Both can be turned off in the viewer's settings.

### More than one Openterface

Use one tab per device. Each tab remembers its own capture device, and a new tab skips cameras that another tab is already showing.

The browser does not expose USB serial numbers or which hub port a device sits on, so it cannot tell which serial port belongs to which capture device. With more than one unit granted, the viewer never connects a serial port on its own: choose it in the browser's port list (Windows shows the COM number, Linux the `tty` name) and move the mouse to check the pairing.

Browsers without Web Serial (Safari, mobile) still get a view-only session. Firefox can get keyboard and mouse control through the community [WebSerial for Firefox](https://addons.mozilla.org/firefox/addon/webserial-for-firefox/) add-on, which needs its companion app installed on the computer. On Firefox the viewer offers to set it up; declining keeps a view-only session, and the offer can be reopened from the setup page. The viewer has not been tested with the add-on yet. The page must be served over HTTPS or from `localhost`.

In the viewer, keyboard input is sent only while the picture has focus. Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>F12</kbd> to hand focus back to the toolbar. In full screen the viewer requests the Keyboard Lock API so system shortcuts such as <kbd>Alt</kbd> + <kbd>Tab</kbd> and the Windows key reach the target; hold <kbd>Esc</kbd> to leave full screen.

## Feature parity with Openterface_QT

| Feature | Status | Notes |
| --- | --- | --- |
| Video capture, resolution and frame rate selection | ✅ Supported | Choices are limited to what the capture device reports. |
| Audio from the target | ✅ Supported | Muted by default; unmute from the toolbar. |
| Keyboard (full HID usage table, up to 6 keys + modifiers) | ✅ Supported | Physical key codes are sent, so the target's layout decides the character. |
| Mouse, absolute mode | ✅ Supported | Letterboxing and zoom are accounted for. |
| Mouse, relative mode | ✅ Supported | Uses Pointer Lock; <kbd>Esc</kbd> releases. |
| Paste text to the target | ✅ Supported | US layout only; characters without a US key are skipped and reported. |
| Shortcut keys (Ctrl+Alt+Del, Win, TTY switching, F-keys, BIOS keys) | ✅ Supported | |
| Latching modifiers for touch / on-screen use | ✅ Supported | |
| Power, sleep, wake and media keys | ✅ Supported | ACPI and consumer reports per the CH9329 protocol. |
| Caps / Num / Scroll Lock indicators | ✅ Supported | Read from the controller every second; click to toggle. |
| Target USB connection status | ✅ Supported | |
| USB port switch, KVM-Go (CH32V208) | ✅ Supported | Serial command `0x17`. |
| USB port switch, Mini-KVM (MS2109) | ✅ Supported | Needs WebHID ("Enable extras"). |
| Target input resolution, refresh rate and HDMI status | ✅ Supported | Needs WebHID. |
| Capture chip firmware version | ✅ Supported | Needs WebHID. |
| Zoom (fit, 150 %, 200 %, 300 %) | ✅ Supported | |
| Full-screen screenshot | ✅ Supported | Saved as PNG through a download. |
| Screen recording | ✅ Supported | MP4 where the browser can encode it, otherwise WebM. |
| Serial console with message filters and raw frame sender | ✅ Supported | Log export replaces the desktop app's log-to-file option. |
| Controller restart and factory reset | ✅ Supported | Behind a confirmation dialog. |
| Hot-plug handling | ✅ Supported | Re-plugged devices reconnect on their own. With several identical units, only the serial port this tab lost is reclaimed. |
| Automatic device detection | 🟡 Partial | Previously granted devices reopen without prompts. Pairing serial ports with capture devices across several units needs a manual choice; see [More than one Openterface](#more-than-one-openterface). |
| Pairing devices by USB hub topology | 🔜 Eventually | Needs system access a web page does not have, for example an optional native helper. |
| Screensaver inhibition | 🟡 Partial | Uses the Screen Wake Lock API, which keeps the host awake while the tab is visible. |
| Firefox | 🟡 Partial | View-only out of the box. Keyboard and mouse through the WebSerial for Firefox add-on, untested. |
| Blocking host system shortcuts | 🟡 Partial | Keyboard Lock in full screen, Chromium only. |
| Area screenshot | 🔜 Planned | |
| Script tool (AutoHotkey-style scripts) | 🔜 Planned | |
| Editing controller USB descriptors (VID, PID, manufacturer, product) | 🔜 Planned | The protocol is documented; it needs careful UX because a bad write can confuse the target. |
| Changing the CH9329 baud rate / work mode | 🔜 Planned | The viewer detects 9600 and 115200 today. |
| Keyboard layouts other than US for paste | 🔜 Planned | |
| Interface translations | 🔜 Planned | English only for now. |
| AI chat assistant, OCR and web search | 🔜 Eventually | Likely through WebMCP once it leaves origin trial, so an agent in the browser can drive the KVM. |
| MCP server for external AI tools | ❌ Not supported | A web page cannot host a server. |
| Firmware updates (capture chip EEPROM, CH32 KeyMod flashing) | ❌ Not supported | Too easy to brick a device from a tab today. Use the official app. |
| EDID editing / renaming the display | ❌ Not supported | Use the official app. |
| Driver installation | ❌ Not supported | Browsers cannot install drivers. Windows may need the CH340/CH9329 driver from WCH. |

## Hardware reference

| Device | Controller (serial) | Capture chip (HID) |
| --- | --- | --- |
| Mini-KVM | CH9329, `1A86:7523`, 9600 or 115200 baud | MS2109, `534D:2109` |
| KVM-Go | CH32V208, `1A86:FE0C`, 115200 baud | MS2130S, `345F:2132` |
| Newer revisions | | MS2109S, `345F:2109` |

The serial protocol follows the [CH9329 datasheet](https://github.com/TechxArtisanStudio/Openterface_Mini-KVM_Hardware/blob/main/part/ch9329/ch9329_chip_serial_communication_protocol_zh.pdf); the CH32V208 firmware speaks the same frames plus a USB switch command. Capture chip registers come from the Openterface_QT sources.

## Development

Requires [Bun](https://bun.sh) (npm works too).

```bash
bun install
bun run dev        # http://localhost:3000
bun run test       # protocol unit tests
bun run typecheck
```

`localhost` counts as a secure origin, so Web Serial and WebHID work in development.

## Deploying

The app is a client-only SPA (`ssr: false`) with no server routes, so any static host works.

### Cloudflare Workers

`wrangler.jsonc` deploys the generated site as a static-assets-only Worker with SPA fallback. No Worker code runs per request, so there is no Nitro server preset to configure.

```bash
bun run cf:dev     # nuxt generate + wrangler dev
bun run cf:deploy  # nuxt generate + wrangler deploy
```

Security headers live in `public/_headers`.

### Docker

```bash
docker build -t openterface-viewer .
docker run -p 3000:3000 openterface-viewer
```

Published images are built by the release workflow to `ghcr.io/kashalls/openterface-viewer`. Remember that browsers only allow device access over HTTPS, so put the container behind a TLS-terminating proxy unless you browse it from `localhost`.
