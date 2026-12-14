# IOT Codx

**IOT Codx** is an AI-powered web electronics and microcontroller simulation platform inspired by Wokwi, built with **Next.js (App Router + TypeScript)**, **MongoDB (`mongodb` Node.js driver)**, client-side **`avr8js`** hardware simulation, and **Docker `arduino-cli`** compilation support.

---

## Core Capabilities

- **Futuristic Dark Developer IDE:** Landing page, responsive dashboard, project templates, component catalog, user profile, and multi-mode IDE workbench (`Code Editor`, `Split View`, `Circuit Designer`).
- **Interactive Circuit Designer (`@xyflow/react` + `@wokwi/elements`):** Drag-and-drop components, virtual 400-point breadboard, pin-level compatibility checking, duplicate-wire prevention, wire color editing, undo/redo, and `diagram.json` v1 import/export.
- **Embedded Code Editor (`@monaco-editor/react`):** VS Code-like dark editor (`iot-codx-dark`) with Arduino C++ & MicroPython syntax/snippets, file explorer, code tabs, deterministic formatter, board/language selectors, and reset protection.
- **6-Layer Hardware Simulation (`avr8js`):** Strictly separated Hardware Rendering, Circuit Connectivity, Electrical Validation, Firmware Compilation, Firmware Execution (`avr8js` ATmega328P @ 16 MHz), and Component Behavior (LED, RGB LED, Resistors, Pushbutton, Potentiometer, Buzzer, Servo, HC-SR04, DHT22, SSD1306 OLED, LCD1602).
- **AI Hardware & Code Co-Pilot:** Deterministic Electrical Rule Checking (`/api/ai/debug-circuit`) plus provider-agnostic AI orchestration (`/api/ai/*`), explicit confirmation before applying changes, and Undo/Redo preservation.
- **MongoDB Auth & Cloud Storage:** Next.js Route Handlers (`/api/auth/*`, `/api/projects/*`, `/api/templates`, `/api/simulation-sessions/*`) using `bcryptjs` password hashing, `jose` HS256 JWTs, and direct **MongoDB** collections (`users`, `projects`, `project_versions`, `component_templates`, `simulation_sessions`).

---

## Repository Structure

```text
IOT-Codx/
├── apps/web/
│   └── src/
│       ├── app/
│       │   ├── api/          # Next.js API Route Handlers (/api/health, /api/auth/*, /api/projects/*, /api/templates, /api/validate, /api/compile, /api/ai/*)
│       │   ├── auth/         # /auth/login, /auth/register, /auth/forgot-password
│       │   ├── dashboard/    # Dashboard, projects, templates, components, profile, settings
│       │   └── ide/          # /ide/[projectId] IDE Workbench
│       ├── features/         # circuit-editor, code-editor, ai-copilot, simulation, serial-monitor, dashboard
│       └── lib/
│           ├── server/       # Direct MongoDB driver, bcrypt/JWT auth, repositories, ERC & Docker compiler
│           └── ...           # Typed API clients & client workspace stores
├── shared/
│   ├── schemas/              # Canonical diagram.schema.json (v1)
│   ├── samples/              # Verified sample circuits (.diagram.json)
│   └── types/                # Shared TypeScript interfaces (@iot-codx/shared)
├── docker/
│   └── arduino-sandbox.Dockerfile
├── docs/                     # Deployment, Environment, Testing, and Known Limitations docs
└── vercel.json               # Vercel monorepo build configuration
```

---

## Local Development Quickstart

1. Install **MongoDB Community Server** (`mongodb://localhost:27017`) and optionally open **MongoDB Compass**.
2. Install dependencies and configure env:
   ```bash
   npm install
   cp apps/web/.env.example apps/web/.env.local
   # Set a strong JWT_SECRET_KEY in apps/web/.env.local
   npm run dev:web
   ```
3. Open `http://localhost:3000`.
