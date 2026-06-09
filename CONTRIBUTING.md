# 🤝 Contributing to Zombie Arena: Kill Rush

First off — thank you for taking the time to contribute! 🎉  
This is an open-source browser FPS built with Three.js and Node.js. All contributions are welcome, big or small.

---

## 📋 Table of Contents
- [Code of Conduct](#code-of-conduct)
- [How Can I Contribute?](#how-can-i-contribute)
- [Development Setup](#development-setup)
- [Pull Request Rules](#pull-request-rules)
- [Commit Message Style](#commit-message-style)

---

## 🧑‍⚖️ Code of Conduct

- Be respectful and inclusive to all contributors
- No harassment, hate speech, or personal attacks
- Constructive feedback only — we're all here to build something cool

---

## 🛠️ How Can I Contribute?

### 🐛 Report a Bug
Open a [GitHub Issue](https://github.com/sajidhossain8272/zombie-rush/issues) with:
- Steps to reproduce
- Expected vs actual behavior
- Browser + OS + Node version

### 💡 Suggest a Feature
Open an Issue with the label `enhancement`. Describe:
- What the feature does
- Why it improves the game
- Any implementation ideas

### 🔧 Submit Code
Pick an open issue, comment to claim it, then follow the steps below.

---

## 🚀 Development Setup

```bash
# 1. Fork the repo on GitHub, then clone your fork
git clone https://github.com/YOUR_USERNAME/zombie-rush.git
cd zombie-rush

# 2. Start the backend
cd server && npm install && npm start

# 3. Start the frontend (new terminal)
cd client && npm install && npm run dev
```

---

## ✅ Pull Request Rules

1. **Fork** the repo and create your branch from `main`
   ```bash
   git checkout -b feature/my-cool-feature
   ```
2. **Keep PRs focused** — one feature or fix per PR
3. **Test your changes** — make sure the game still runs and nothing is broken
4. **No `node_modules`** — never commit dependencies
5. **Update the README** if you add a new feature or change controls
6. **Link the issue** your PR fixes using `Closes #123` in the PR description

---

## ✍️ Commit Message Style

Use the following format:

```
type: short description (max 72 chars)
```

| Type | When to use |
|------|-------------|
| `feat` | New feature |
| `fix` | Bug fix |
| `perf` | Performance improvement |
| `refactor` | Code restructure (no behavior change) |
| `style` | CSS / visual changes |
| `docs` | Documentation only |
| `chore` | Tooling, configs, deps |

**Examples:**
```
feat: add ammo and reload system
fix: prevent player spawning inside walls
perf: share zombie materials across instances
docs: update controls section in README
```

---

## 📁 Key Files to Know

| File | What it does |
|------|-------------|
| `client/src/Game.js` | Core rendering, physics, weapons, animations |
| `client/src/Network.js` | All socket event emitters/listeners |
| `client/src/UI.js` | Lobby, HUD, menus — all DOM manipulation |
| `client/src/AudioEngine.js` | Procedural Web Audio API sound synthesis |
| `server/game/ZombieAI.js` | Server-authoritative zombie behavior |
| `server/network/SocketHandlers.js` | All socket event handlers |

---

## ❓ Questions?

Open a [GitHub Discussion](https://github.com/sajidhossain8272/zombie-rush/discussions) or an Issue with the `question` label.

Happy coding! 🧟‍♂️🔫
