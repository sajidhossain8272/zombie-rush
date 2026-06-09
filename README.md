# 🧟 Zombie Arena: Kill Rush

> A real-time multiplayer browser-based 3D zombie survival FPS — no game engine required.

![License](https://img.shields.io/badge/license-MIT-green.svg)
![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)
![Three.js](https://img.shields.io/badge/three.js-r160-blue)
![Socket.io](https://img.shields.io/badge/socket.io-4.x-black)
![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)

---

## 🎮 Game Overview

**Zombie Arena: Kill Rush** is a real-time multiplayer zombie survival FPS running entirely in the browser. Players join rooms, ready up, and fight through endless waves of server-authoritative zombies — all powered by raw Three.js WebGL, Node.js, and Socket.io.

- 🏆 **Goal**: Get the highest kill count before the zombies overwhelm you
- 👥 **Multiplayer**: Up to 4 players per room, real-time synchronized
- 🧟 **Endless Waves**: Zombies grow faster and stronger every wave
- 🎯 **Server-Authoritative**: Anti-cheat via server-side hit validation

---

## ✨ Features

| Feature | Details |
|---|---|
| 🌐 **Real-time Multiplayer** | Room codes, Play Now matchmaking, Lobby with Ready system |
| 🎯 **FPS Controls** | Pointer Lock, WASD movement, Sprint, Jump with air control |
| 🔫 **Shooting System** | Full-auto AK-47, server-validated raycasting, bullet spread |
| 🔊 **Procedural Audio** | Web Audio API — gunshots, hit markers, no audio files needed |
| 🧠 **Server-Side Zombie AI** | Authoritative zombie spawning, wave scaling, player tracking |
| 🏗️ **Textured 3D World** | Tileable concrete walls and apocalyptic asphalt ground |
| 🩸 **Blood Particles** | Physics-driven blood particle system on zombie hits |
| 💡 **Muzzle Flash** | Dynamic point light from barrel on every shot |
| 🎒 **First-Person Gun** | AK-47 with hands, chroma-keyed shader, recoil animation |

---

## 🛠️ Tech Stack

### Frontend — `client/`
| Technology | Purpose |
|---|---|
| **[Vite](https://vitejs.dev/)** | Blazing fast dev server and bundler |
| **[Three.js](https://threejs.org/)** | 3D WebGL rendering — meshes, lights, shaders, raycasting |
| **[PointerLockControls](https://threejs.org/docs/#examples/en/controls/PointerLockControls)** | First-person mouse look |
| **[Socket.io Client](https://socket.io/docs/v4/client-api/)** | Real-time bidirectional communication with the game server |
| **Web Audio API** | Procedural audio synthesis (gunshots, hit sounds) — no files needed |
| **GLSL Shaders** | Custom vertex/fragment shaders for billboard sprites & chroma keying |
| **Vanilla CSS** | UI styling — lobby, HUD, damage overlays, glitch animations |

### Backend — `server/`
| Technology | Purpose |
|---|---|
| **[Node.js](https://nodejs.org/)** | JavaScript runtime for the game server |
| **[Express](https://expressjs.com/)** | HTTP server (serves health endpoint, CORS) |
| **[Socket.io](https://socket.io/)** | Real-time WebSocket communication with all clients |
| **[uuid](https://www.npmjs.com/package/uuid)** | Generating unique IDs for zombies |

### Architecture
```
┌────────────────────────────────────────┐
│              Browser (Client)          │
│  Three.js Renderer + PointerLock UI   │
│  Socket.io Client (emit/on events)    │
└─────────────────┬──────────────────────┘
                  │ WebSocket
┌─────────────────▼──────────────────────┐
│           Node.js Game Server          │
│  ┌──────────────┐  ┌─────────────────┐ │
│  │  RoomManager │  │  PlayerManager  │ │
│  └──────┬───────┘  └────────┬────────┘ │
│         │                   │          │
│  ┌──────▼───────────────────▼────────┐ │
│  │       GameLoop (30 TPS)           │ │
│  │  ZombieAI · Collision · Waves     │ │
│  └───────────────────────────────────┘ │
└────────────────────────────────────────┘
```

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) `>= 18.0.0`
- npm `>= 9.0.0`

### 1. Clone the repository
```bash
git clone https://github.com/sajidhossain8272/zombie-rush.git
cd zombie-rush
```

### 2. Start the Backend Server
```bash
cd server
npm install
npm start
# Server runs on http://localhost:3000
```

### 3. Start the Frontend Dev Server
```bash
cd client
npm install
npm run dev
# Client runs on http://localhost:5173
```

### 4. Play!
Open `http://localhost:5173` in your browser. Open a second tab to test multiplayer!

---

## 🎮 Controls

| Key / Action | Control |
|---|---|
| **W A S D** | Move |
| **Shift** | Sprint |
| **Space** | Jump |
| **Left Click (hold)** | Shoot (full-auto) |
| **Right Click (hold)** | Aim Down Sights (ADS) |
| **R** | Reload |
| **Esc** | Release mouse / Pause |

---

## 📁 Project Structure

```
zombie-rush/
├── client/                  # Frontend (Vite + Three.js)
│   ├── public/
│   │   └── assets/          # Generated textures & sprites
│   │       ├── ak47_hands.png
│   │       ├── zombie.png
│   │       ├── ground.png
│   │       └── wall.png
│   ├── src/
│   │   ├── Game.js          # Core 3D engine, physics, rendering
│   │   ├── Network.js       # Socket.io client wrapper
│   │   ├── UI.js            # DOM UI — lobby, HUD, menus
│   │   └── AudioEngine.js   # Procedural Web Audio API sounds
│   ├── index.html           # App entry point
│   └── style.css            # Global styles
│
└── server/                  # Backend (Node.js + Socket.io)
    ├── game/
    │   ├── RoomManager.js   # Room creation, joining, host management
    │   ├── PlayerManager.js # Player state tracking
    │   ├── ZombieAI.js      # Server-authoritative zombie AI
    │   └── GameLoop.js      # 30 TPS game tick loop
    ├── network/
    │   └── SocketHandlers.js # All socket event handlers
    └── server.js            # Express + Socket.io bootstrap
```

---

## 🤝 Contributing

We welcome contributions! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before submitting a pull request.

---

## 📜 License

This project is licensed under the **MIT License** — see [LICENSE](./LICENSE) for details.

---

## 🙏 Acknowledgements

- [Three.js](https://threejs.org/) — The incredible WebGL library that makes this possible
- [Socket.io](https://socket.io/) — Seamless real-time communication
- [Vite](https://vitejs.dev/) — Instant HMR and lightning-fast bundling
