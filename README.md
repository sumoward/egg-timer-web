# Egg, exactly — the web app

[![Pages CI](https://github.com/sumoward/egg-timer-web/actions/workflows/pages.yml/badge.svg)](https://github.com/sumoward/egg-timer-web/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-1f7a4c.svg)](LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-1f7a4c.svg)](package.json)

A little timer for a better breakfast. **Day 4** of Brian's [egg timer collection](https://github.com/sumoward/egg-timer-site).

Run locally using the instructions below, or deploy to HTTPS for installation on other devices. This is an installable, offline-capable PWA, not an app-store listing. The optional Pages deployment uses https://sumoward.github.io/egg-timer-web/ only when enabled; this is not a claim that a hosted instance is live.

## Cook

Choose **soft (6 min / 360 s)**, **medium (8 min / 480 s)** or **hard (11 min / 660 s)**. These starting points assume **large, fridge-cold eggs lowered into already-boiling water**. Keep a gentle boil and start when the eggs go in. Size, temperature, altitude and personal preference affect results.

The alarm repeats until you choose **Stop alarm**. The visible alert survives reloads and remains until acknowledged. Transfer your eggs to ice water, stop the cooking alarm, then choose **Start 2-min ice bath**. The separate **120-second** bath never starts automatically. Only one phase can run; reset to change presets. Pausing the countdown does not pause the cooking.

### Important browser limits

**Keep the app open, your device awake, and the volume audible for an on-time alarm.** Web apps cannot reliably wake a sleeping phone, run after being closed, or ring while the browser/OS suspends them. Installing the app does not remove these limits. There are no push notifications or server alarms. The optional screen wake lock helps while the app is visible, but the browser or battery saver can refuse or release it. If audio is blocked after reopening, the persistent alert includes **Enable alarm sound**. Silent mode, system volume and browser audio policies still apply.

The timer stores an absolute deadline, not a count of browser ticks: switching tabs, background throttling, reloading, or sleeping does not slow the countdown. On returning after the deadline, it immediately shows the missed alert and original ready time. It cannot undo overcooking. Manual system-clock changes change the countdown. Stored state is shared across same-origin tabs; Web Locks serialize controls in supporting browsers. Without Web Locks, simultaneous clicks in different tabs are last-write-wins. Clearing browser data resets the timer.

## Install & use offline

1. Open the app once online over HTTPS. Wait for **Ready offline**, which confirms the app shell, fonts, icons and alarm are cached.
2. On **Android Chrome**, use the browser menu → Install app / Add to Home screen. On **desktop Chrome or Edge**, use the install icon in the address bar or browser menu. The app's **Install app** button also offers a native prompt when supported.
3. On **iPhone / iPad**, open in Safari → Share → Add to Home Screen. On recent **Mac Safari**, use File → Add to Dock. Browser wording can vary.
4. Reopen from the home screen or desktop. The app, timer and sound work without a connection, including offline reloads in a normal tab. Browser storage eviction or clearing site data requires another online visit.

Updates wait until **all app tabs/windows close** so an active timer is not forcibly reloaded. Reopen online to use the newly cached version. Other apps' service workers and caches on the shared GitHub Pages origin are left untouched.

## Develop

Node.js 22+ and Python 3; **no dependencies, npm install, or pre-commit hooks**.

```sh
npm test
npm run check
npm start
# http://localhost:4173
```

`npm run build` produces `dist/`. Test at localhost or HTTPS: service workers do not work from `file://` or insecure remote HTTP. All paths are relative, including the manifest and worker scope, for project GitHub Pages hosting.

`timer.js` contains pure, tested transitions; `app.js` owns storage, audio, wake lock, UI and install support. `sw.js` caches the complete offline shell. Bump its cache version when changing shell files. Tests exercise preset values, sleep/reload recovery, persistent alarms, the user-started bath, pause/resume, invalid storage, and worker cache isolation. These are automated logic tests, not a claim of real-phone OS alarm verification.

To regenerate original PNG icons: `python3 scripts/generate_icons.py` (standard library only).

## Deploy on GitHub Pages

Hosting is optional. The included workflow always tests/builds pull requests and `main`, but checks the Pages configuration before deploying. If Pages is disabled, inaccessible, or not configured for GitHub Actions, deployment is skipped without failing the build.

To opt in later, a repository administrator can set **Build and deployment → Source → GitHub Actions** in [Settings → Pages](https://github.com/sumoward/egg-timer-web/settings/pages), then run **Test and deploy** from the Actions tab (or push to `main`). It publishes `dist/` to the project URL above.

## Privacy & credits

No account, analytics, tracking, cookies, third-party requests, or backend. Your selected preset and timer live only in localStorage on this browser; app assets live in the service-worker cache. External collection/source links navigate only when clicked. Clear this site's browser data to remove both.

Cream, terracotta and yolk-gold styling, and locally hosted DM Sans / Libre Caslon Display fonts, follow [the showcase](https://github.com/sumoward/egg-timer-site). Font license notices are in `assets/`. The original three-note bell is from [the Chrome extension](https://github.com/sumoward/egg-timer-chrome), copyright 2026 Brian Ward, MIT (see LICENSE). The egg artwork and PNG icon generator are original. MIT licensed.

## Documentation

- [Wiki](https://github.com/sumoward/egg-timer-web/wiki) — project notes and AI lessons learned.
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)
- Licence: MIT — see [`LICENSE`](LICENSE).
