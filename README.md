<div align="center">
  <p><strong>English</strong> · <a href="./README.pt-BR.md">Português</a></p>

  <img src="./assets/icon.png" width="132" alt="WhatsApp Xtra logo">

  <h1>WhatsApp Xtra</h1>

  <p><strong>Your WhatsApp, with real extra features.</strong></p>
  <p>An open source desktop client for WhatsApp Web for **Windows, Linux and macOS**, with multiple accounts, productivity tools, privacy controls, reports and full customization.</p>

  <p>
    <img src="https://img.shields.io/badge/Electron-45-47848F?style=for-the-badge&logo=electron&logoColor=white" alt="Electron 45">
    <img src="https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=for-the-badge&logo=windows11&logoColor=white" alt="Windows 10 and 11">
    <img src="https://img.shields.io/badge/Linux-AppImage%20%7C%20DEB%20%7C%20RPM-FCC624?style=for-the-badge&logo=linux&logoColor=black" alt="Linux">
    <img src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%7C%20Intel-000000?style=for-the-badge&logo=apple&logoColor=white" alt="macOS">
    <img src="https://img.shields.io/badge/License-MIT-25D366?style=for-the-badge" alt="MIT License">
  </p>

  <p>
    <a href="#-highlights">Highlights</a> •
    <a href="#-installation">Installation</a> •
    <a href="#-languages">Languages</a> •
    <a href="#-security">Security</a> •
    <a href="#%EF%B8%8F-shortcuts">Shortcuts</a> •
    <a href="#-contributing">Contributing</a>
  </p>
</div>

---

## About

**WhatsApp Xtra** is an unofficial desktop client built with Electron on top of WhatsApp Web. It keeps the original experience and adds tools for people who use WhatsApp every day: multiple accounts, a dashboard, reports, quick replies, scheduling, bulk sending, deleted-message recovery, custom notifications and privacy controls.

Settings, sessions and Xtra data are stored locally on your computer. The project has no intermediate server of its own for your conversations.

> [!IMPORTANT]
> WhatsApp Xtra is not affiliated with, authorized or maintained by WhatsApp LLC or Meta. Use automation and bulk sending responsibly and respect WhatsApp's terms.

## ✨ Highlights

| | Feature | What it offers |
|:--:|---|---|
| 👥 | **Multiple accounts** | Isolated sessions, profile photo, quick switching and notifications tagged by account. |
| 📊 | **Dashboard** | Home screen with configurable widgets: unread, activity, calls, pending replies and more. |
| 📈 | **Reports** | Reply time per contact and group, hourly peaks, calls and export to HTML or CSV. |
| 🏷️ | **Labels** | Organize chats and filter the chat list by label. |
| ⚡ | **Productivity** | Quick replies, scheduling, CSV bulk sending and open chat by number. |
| 🗑️ | **Deleted messages** | Local history of texts and media captured before deletion. |
| 🔒 | **Privacy** | Peek mode, ghost mode, password lock and blur for sensitive information. |
| 🔔 | **Smart notifications** | Quick-reply popup and different sounds for contacts, groups and alerts. |
| 🎨 | **Customization** | Themes, wallpaper, font size, zoom and custom CSS. |
| 🌍 | **Multilingual** | System detection, manual selection and easy-to-translate JSON catalogs. |
| 🖥️ | **Desktop integration** | System tray, global shortcuts, auto-update and installers for **Windows, Linux and macOS**. |
| 🔐 | **Security** | Sandboxed web views, validated IPC, data encrypted at rest. See [Security](#-security). |

## 🧰 Features

<details open>
<summary><strong>Chats and productivity</strong></summary>

- Quick replies with shortcuts like `/hi`, `/thx` and custom templates.
- Schedule messages to any contact or group, with template variables.
- CSV bulk sending with variables such as `{{name}}`, `{{date}}` and `{{time}}`.
- Open a chat by phone number without saving the contact.
- Export any chat (contact or group) by period, as CSV or HTML with images and stickers.
- Export contacts, group members and deleted messages.
- Colored labels with a filter right in the chat list.

</details>

<details>
<summary><strong>Dashboard and reports</strong></summary>

- Widgets you can add, remove, reorder and resize (1 to 6 columns).
- Unread, active chats, received/sent today, missed calls, pinned and muted chats.
- 7-day activity and call charts.
- Reply-time report per contact and per group: average, median and worst delay.
- Chats waiting for your reply and for how long.
- Hourly peaks, message types and call log with durations.

</details>

<details>
<summary><strong>History and deleted messages</strong></summary>

- Searchable local message cache.
- Records messages deleted by contacts **and by you**, in chats and groups, with a visual marker inside the chat.
- Recovers text, images, videos, audio, documents and stickers when captured before deletion.
- Configurable retention: `0` keeps records until you clear them manually.

> Recovery requires the app to be open and the message or media to have been synced before it was deleted.

</details>

<details>
<summary><strong>Privacy and security</strong></summary>

- **Peek:** read messages without sending read receipts at that moment.
- **Ghost mode:** control read receipts, online presence and typing indicator.
- Blur messages, chat list, photos and names.
- Password lock.
- Local data (message history, media, schedules, notes, labels, saved PIN) is encrypted at rest with AES-256-GCM; the key is protected by the OS vault (Windows DPAPI, macOS Keychain, Linux libsecret). Without a vault the app warns and stores plain text.
- Global notification pause and per-account mute.

</details>

<details>
<summary><strong>Sounds and notifications</strong></summary>

| Situation | Default sound |
|---|---|
| Regular notification | `notification.wav` |
| Group message | `pop.wav` |
| Quick-reply popup | `popup.wav` |

- Custom sound per contact.
- Local files in WAV, MP3, OGG, M4A and other formats supported by the OS.
- Quick-reply popup, tagged with the source account when you use several accounts.
- WhatsApp's native sound is replaced by the rules above.

</details>

<details>
<summary><strong>Appearance and integration</strong></summary>

- Light, dark and automatic themes.
- Custom accent color, font size, zoom and wallpaper.
- Custom CSS for advanced tweaks.
- Tray icon with unread counter.
- Start with the system and start minimized.
- Configurable spell checker.

</details>

## 🚀 Installation

### Download

Get the latest installer from [Releases](https://github.com/devbyrossi/WhatsApp-Xtras/releases/latest):

| OS | File | Auto-update |
|---|---|---|
| Windows | `WhatsApp-Xtra-Setup-x.y.z.exe` | ✅ |
| Windows (portable) | `WhatsApp-Xtra-Portable-x.y.z.exe` | — |
| Linux | `.AppImage` | ✅ |
| Linux | `.deb` / `.rpm` / `.tar.gz` | — |
| macOS (Apple Silicon / Intel) | `WhatsApp-Xtra-x.y.z-arm64.dmg` / `-x64.dmg` | — |

Installed versions check GitHub for updates, download them in the background and ask to restart — no reinstall needed. You can also use **Help → Check for updates**.

> Builds are not code-signed yet. Windows SmartScreen may warn on first install (**More info → Run anyway**). On macOS, right-click the app → **Open** (or run `xattr -cr "/Applications/WhatsApp Xtra.app"`). Without a signing certificate, macOS cannot auto-update: download new versions from Releases.


### Requirements

- [Node.js](https://nodejs.org/) and npm
- Git

### Run from source

```bash
git clone https://github.com/devbyrossi/WhatsApp-Xtras.git
cd WhatsApp-Xtras
npm install
npm start
```

Development mode with Chromium DevTools:

```bash
npm run dev
```

## 📦 Build installers

| Platform | Command | Formats |
|---|---|---|
| Windows | `npm run dist:win` | NSIS installer `.exe` |
| Windows portable | `npm run dist:win:portable` | Portable `.exe` |
| Linux | `npm run dist:linux` | AppImage, DEB, RPM and TAR.GZ |
| macOS | `npm run dist:mac` (on a Mac) | DMG and ZIP, Intel and Apple Silicon |
| All | `npm run dist:all` | All configured formats |

Artifacts are saved to `dist/`. The Windows installer works both for a first install and for updates: accounts, sessions, history and preferences are kept.

## 🌍 Languages

The language is detected from the operating system. Currently included:

- English (`en`, fallback)
- Brazilian Portuguese (`pt-BR`)

You can also choose it in **Preferences → Language**.

### Add a translation

Languages are discovered automatically from `src/locales/*.json`.

```bash
npm run i18n:new -- es     # create a catalog from the fallback language
npm run i18n:check         # check structure and missing keys
npm start -- --locale=es   # test without changing the saved preference
```

Full guide: [`src/locales/README.md`](./src/locales/README.md).

## ⌨️ Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl + Shift + P` | Open the WhatsApp Xtra panel |
| `Ctrl + Shift + B` | Bulk sending |
| `Ctrl + Shift + S` | Schedule a message |
| `Ctrl + Shift + O` | Open chat by number |
| `Ctrl + Shift + E` | Toggle peek mode |
| `Ctrl + Shift + F` | Toggle ghost mode |
| `Ctrl + Shift + H` | Hide or show the window |
| `Ctrl + Shift + R` | Reload the current account |
| `Ctrl + Shift + Tab` | Switch accounts |
| `Ctrl + L` | Lock the app |
| `Ctrl + ,` | Preferences |

## 🔐 Security

WhatsApp Xtra runs the WhatsApp Web page inside Electron, so the app treats that page as untrusted:

- **Sandboxed renderer** for every WhatsApp view and call window; the preload gets what it needs from the main process.
- **Validated IPC**: every channel that touches the system is checked in the main process. The page cannot open arbitrary paths, run non-web links, change privileged settings, or wipe history without a confirmation.
- **Exact-host navigation rules**, permissions (camera, microphone, screen, clipboard) only for WhatsApp, and local windows that cannot navigate away.
- **Encryption at rest** (AES-256-GCM, key protected by the OS vault) and a lock PIN that is verified in the main process with rate limiting.
- **Exports are safe to open**: CSV cells that look like formulas are neutralized and exported HTML carries a strict CSP.
- Current **Electron 45** (Chromium 156); production dependencies have no known vulnerabilities (`npm audit --omit=dev`).

Release builds are not code-signed yet, so Windows SmartScreen and macOS Gatekeeper warn on first launch. Found a vulnerability? Please read [`SECURITY.md`](./SECURITY.md) and report it privately.

## 🗂️ App data

Sessions, preferences and history live outside the install folder, so updating or reinstalling keeps your settings.

| OS | Default directory |
|---|---|
| Windows | `%APPDATA%\WhatsApp Xtra` |
| Linux | `~/.config/WhatsApp Xtra` |
| macOS | `~/Library/Application Support/WhatsApp Xtra` |

<details>
<summary><strong>Project structure</strong></summary>

```text
WhatsApp-Xtras/
├── assets/              # Icons, images and sounds
├── scripts/             # Asset generation and i18n tools
├── src/
│   ├── inject/          # UI and features injected into WhatsApp Web
│   ├── locales/         # Translation catalogs
│   ├── main/            # Electron main process
│   ├── preload/         # Secure bridges between processes
│   ├── quickreply/      # Quick-reply popup
│   ├── settings/        # Preferences window
│   ├── shared/          # Shared code and i18n
│   └── shell/           # Main window shell
└── package.json
```

</details>

## 🤝 Contributing

Contributions are welcome: fixes, translations, UI improvements and docs. Read [`CONTRIBUTING.md`](./CONTRIBUTING.md) first — especially the privacy rules: never commit screenshots of real chats, names, phone numbers or chat IDs.

Found a bug or have an idea? [Open an issue](https://github.com/devbyrossi/WhatsApp-Xtras/issues). Security issues: see [`SECURITY.md`](./SECURITY.md).

## ⚖️ Disclaimer

This is an independent, unofficial project. **WhatsApp** is a trademark of its respective owners. Use at your own risk; the author is not responsible for account bans, data loss or misuse.

## 📄 License

Released under the MIT License. See [`LICENSE`](./LICENSE).

<div align="center">
  <p>Made with ❤️ by <a href="https://github.com/devbyrossi">Vinicius Rossi</a>.</p>
  <p><a href="#whatsapp-xtra">Back to top ↑</a></p>
</div>
