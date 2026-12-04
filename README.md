# 🖥️ DeskOpenC

DeskOpenC is a high-performance GUI automation framework designed specifically for **OpenCode**. It enables AI agents to possess "eyes" and "hands" within an isolated Linux environment, allowing them to interact with any graphical application, website, or OS feature just like a human would.

## 🚀 Overview

Unlike traditional API-based automations, DeskOpenC operates at the pixel and input level. It leverages a lightweight Debian-based Docker container equipped with an XFCE desktop and VNC, giving the agent a fully functional workstation.

### Key Capabilities
- **Visual Intelligence**: Takes real-time snapshots of the desktop to analyze the current state.
- **Human-Like Input**: Simulates precise mouse movements, clicks, scrolls, and keystrokes.
- **Atomic Batches**: Executes complex sequences of actions (Move $\rightarrow$ Wait $\rightarrow$ Click $\rightarrow$ Type) in a single synchronized burst to eliminate lag and jitter.
- **Isolated Environment**: Completely sandboxed in Docker, ensuring the host system remains untouched.

---

## 🛠️ Architecture

### Technical Stack
- **OS**: Debian Bookworm Slim
- **Desktop Environment**: XFCE4
- **Connectivity**: TigerVNC / noVNC (Web-accessible GUI)
- **Automation Engine**: `xdotool` & `scrot`
- **Orchestration**: Docker Compose
- **Agent Interface**: TypeScript / OpenCode Plugin System

### Layout
```text
.
├── .opencode/
│   ├── skills/
│   │   └── deskopenc/
│   │       └── SKILL.md       # Instructions for the AI agent
│   └── tools/
│       └── desktop_control.ts # High-performance glue code
└── docker/
    ├── Dockerfile             # Optimized Linux Image
    ├── docker-compose.yml     # Deployment config
    └── start-desktop.sh       # Entrypoint & VNC bootstrapper
```

---

## 📦 Quick Start

### 1. Deploy the Environment
```bash
docker compose -f docker/docker-compose.yml up -d
```

### 2. Access the Live View
Open your browser and navigate to:
👉 `http://localhost:6080/vnc.html`
**(Default Password: `opencode`)**

### 3. Integrate with OpenCode
Drop the `.opencode` folder into your project root. The agent will automatically acquire the `deskopenc` skill and the `desktop_control` tool.

---

## 🕹️ Usage Flow for Agents

To achieve reliable automation, the agent follows the **Observed Action Cycle**:

1. **SNAPSHOT**: Call `screenshot` $\rightarrow$ Analyze pixels.
2. **PLAN**: Determine Target Coordinates $(X, Y)$.
3. **EXECUTE**: Send a `batch` of interactions.
4. **VERIFY**: Call `screenshot` $\rightarrow$ Confirm success.

Example workflow: `Launch Browser` $\rightarrow$ `Navigate to URL` $\rightarrow$ `Click Login` $\rightarrow$ `Type Credentials` $\rightarrow$ `Submit`.

---

## 🛡️ Safety & Isolation
DeskOpenC is designed for safety. The container runs with restricted privileges, providing a secure playground for testing automated workflows without risking sensitive data on the main machine.

---

© 2026 Pyrzege CLB - Powering Autonomous GUI Interactions.
