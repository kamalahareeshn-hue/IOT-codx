# IOT Codx — Phased Development Roadmap

> **Platform:** IOT Codx  
> **Delivery Strategy:** Iterative, vertically verifiable milestones. No phase is complete until its functional and verification exit criteria pass.

---

## Roadmap Overview

```mermaid
flowchart LR
    P0["Phase 0: Foundation & Brand System"] --> P1["Phase 1: IDE Shell & Docker Compiler"]
    P1 --> P2["Phase 2: Real avr8js Simulation & Serial"]
    P2 --> P3["Phase 3: React Flow Circuit & Breadboard"]
    P3 --> P4["Phase 4: MongoDB & FastAPI Auth Persistence"]
    P4 --> P5["Phase 5: AI Hardware & Code Co-Pilot"]
    P5 --> P6["Phase 6: Multi-Engine & MicroPython Expansion"]
```

---

## Phase 0: Foundation, Brand Identity & Workspace Scaffolding
**Goal:** Establish repository structure, futuristic dark IDE design tokens, shared TypeScript contracts, and local dev tooling.

### Deliverables
- Monorepo / multi-service structure (`apps/web`, `backend`).
- **IOT Codx** brand assets (SVG emblem, wordmark, favicon, metadata) and Tailwind/CSS design token theme (dark obsidian surfaces, cyan/violet instrumentation accents, `Inter` + `JetBrains Mono`).
- Base `shadcn/ui` component library configured for the dark IDE theme.
- FastAPI service skeleton with `/api/v1/health`, Pydantic settings, and `pytest` harness.
- Canonical `diagram.schema.json` TypeScript types + Zod validators.

### Exit Criteria
- `apps/web` builds cleanly with zero TypeScript errors (`tsc --noEmit`).
- `services/api` passes `/api/v1/health` tests via `pytest`.
- Landing/IDE preview renders the **IOT Codx** dark workbench shell cleanly.

---

## Phase 1: Code Editor & Real Arduino CLI Compilation Pipeline
**Goal:** Enable users to write Arduino C++ code in Monaco Editor and compile it into real `.hex` binaries via a sandboxed Docker `arduino-cli` backend.

### Deliverables
- **Frontend:**
  - Resizable IDE layout (File Explorer, Monaco Editor with C++/Arduino syntax, Compiler Output Console, Top Toolbar).
  - Multi-file tab state in Zustand (`sketch.ino`, additional `.h`/`.cpp` tabs).
  - Compiler diagnostic mapper converting backend line/column errors into Monaco inline squiggles.
- **Backend:**
  - Hardened `arduino-sandbox.Dockerfile` preloaded with `arduino-cli` and `arduino:avr` core.
  - `DockerRunner` enforcing `--network=none`, memory/CPU/PID limits, path sanitization, and 20s timeout.
  - `POST /api/v1/compile` endpoint returning `.hex` payload + structured compiler diagnostics.
  - Content-hash build cache to avoid recompiling identical sketches.

### Exit Criteria
- Valid Arduino Blink sketch compiles via FastAPI + Docker and returns a real Intel HEX binary.
- Intentional syntax error (e.g. missing `;`) returns exact line/column diagnostic and displays a red squiggle in Monaco.
- Security tests confirm container has no network access and rejects path traversal filenames.

---

## Phase 2: Real `avr8js` Simulation Runtime & Serial Monitor
**Goal:** Execute compiled `.hex` binaries on a real AVR CPU inside a Web Worker, driving initial `@wokwi/elements` hardware and a live bidirectional Serial Monitor.

### Deliverables
- **Simulation Core:**
  - `ISimulationEngine` interface and `AVR8SimulationEngine` (`avr8js` + `intel-hex`).
  - Dedicated `simulation.worker.ts` running at 16 MHz target clock with Start / Pause / Stop / Reset controls and real-time simulation clock telemetry.
  - Real `AVRIOPort` (digital GPIO + Timer PWM duty estimation), `AVRUSART` (TX/RX), and `AVRADC` bindings.
- **Initial Hardware Visualization (Fixed Starter Rig before full canvas):**
  - `@wokwi/elements` Arduino Uno (`<wokwi-arduino-uno>`), LED (`<wokwi-led>`), Pushbutton (`<wokwi-pushbutton>`), Resistor (`<wokwi-resistor>`).
  - Real button click events injecting HIGH/LOW levels back into `avr8js` input pins.
- **Serial Monitor Dock:**
  - Real-time USART byte stream display, baud rate selector, timestamps, autoscroll, clear, and TX input bar.

### Exit Criteria
- Compiling and running a `digitalWrite(13, HIGH/LOW)` sketch physically blinks the `<wokwi-led>` at the programmed `delay(ms)` cadence.
- `analogWrite(9, ...)` drives smooth PWM brightness on a PWM-capable pin.
- `Serial.println(...)` and `Serial.read()` communicate genuinely through `avr8js` USART0.
- Main UI remains responsive (>= 60 FPS) while simulation runs in the Web Worker.

---

## Phase 3: Interactive Circuit Canvas, Virtual Breadboard & Netlist Engine
**Goal:** Replace the starter fixed rig with a full drag-and-drop React Flow (`@xyflow/react`) circuit editor, virtual breadboard connectivity, custom wiring, and Electrical Rule Checking (ERC).

### Deliverables
- **Component Registry (Shared Contract):**
  - Authoritative definitions for Arduino Uno, Half Breadboard, LED, Resistor, Pushbutton, Potentiometer, Piezo Buzzer, 7-Segment / Servo (initial set).
- **Interactive Canvas (`@xyflow/react`):**
  - Drag-and-drop from searchable Component Palette onto the dot-grid canvas.
  - `<BreadboardNode>` with accurate 30-column `a-e` / `f-j` tie-points and `+`/`-` power rails; components placed on breadboard holes snap and bind automatically.
  - Pin-level handles with hover pinouts, wire color selector, orthogonal/step wire edges, rotation, delete, and undo/redo history.
  - Property Inspector panel (edit resistor Ohms, LED color, potentiometer angle, wire color).
- **Netlist Resolver & ERC Engine:**
  - Union-Find netlist builder bridging wires + breadboard rails + component pins.
  - Live ERC diagnostics panel detecting: `VCC_GND_SHORT`, `LED_NO_RESISTOR`, `LED_REVERSED_POLARITY`, `FLOATING_INPUT`, and `PIN_CONFLICT`.
  - Simulation Worker consumes the resolved `Netlist` dynamically so arbitrary user-wired circuits simulate truthfully.

### Exit Criteria
- User can drag an Arduino Uno, breadboard, 220Ω resistor, and LED onto the canvas, wire `D13 -> breadboard -> resistor -> LED -> GND`, compile, and watch it blink.
- Moving the wire from `D13` to `D12` without changing code stops the LED from blinking (proving real netlist-driven simulation).
- Shorting `5V` to `GND` triggers an immediate `VCC_GND_SHORT` ERC error and blocks unsafe power-up.

---

## Phase 4: MongoDB Persistence, Authentication & Project Management
**Goal:** Add user accounts, persistent cloud projects, auto-save, and project management dashboard.

### Deliverables
- **Database & Auth:**
  - MongoDB collections (`users`, `projects`, `project_versions`, `component_templates`, `simulation_sessions`) with `$jsonSchema` validation and indexes.
  - Registration/Login/Logout/Profile flows via FastAPI (`bcrypt` + HS256 JWT).
  - Strict owner isolation checks across `/api/projects/*` and `/api/simulation-sessions/*`.
- **Project Management UX:**
  - `/dashboard` workspace listing user projects, search/filter, Create New Project (templates: Blank Uno, Blink Lab, Serial Echo), Duplicate/Fork, Rename, and Delete.
  - Auto-save with dirty-state indicator and manual Save (`Ctrl+S`) inside `/ide/[projectId]`.
  - Version history snapshots & restore.

### Exit Criteria
- Authenticated user creates a project, modifies code and circuit wiring, refreshes the browser, and restores exact code + diagram state from MongoDB.
- Isolation tests confirm User B cannot modify or read User A's private project (`403`).

---

## Phase 5: AI Hardware & Code Co-Pilot
**Goal:** Integrate real, grounded LLM intelligence for interactive hardware debugging, text-prompt circuit generation, and wiring/code error repair.

### Deliverables
- **Backend AI Orchestrator (`services/api`):**
  - Provider-agnostic LLM client (supports OpenAI / Anthropic / Gemini via env config; fails explicitly with clear status if unconfigured—zero hardcoded fake answers).
  - `POST /api/v1/ai/chat`: Context-aware streaming/structured assistant receiving active files, diagram JSON, ERC issues, and compiler errors.
  - `POST /api/v1/ai/generate-circuit`: Structured JSON output validated by `CircuitValidator` against the Component Registry + automated ERC repair loop.
  - `POST /api/v1/ai/diagnose`: Correlates firmware pin usage (`pinMode`, `digitalWrite`, `analogRead`) with netlist connectivity to surface wiring mismatches and synchronized patches.
- **Frontend Co-Pilot UI:**
  - Collapsible right-hand **AI Co-Pilot** drawer with chat history, context chips (Attached: `sketch.ino`, `diagram.json`, `2 ERC warnings`), and "Prompt to Circuit" generator modal.
  - Side-by-side code diff preview and circuit change summary with explicit **Apply Patch** / **Discard** actions.

### Exit Criteria
- Prompting *"Create a 3-LED traffic light with a pedestrian button on Arduino Uno"* produces a valid, ERC-clean circuit + compilable `.ino` sketch that runs in `avr8js` immediately after applying.
- Intentionally wiring an LED to `D7` while code writes to `D13` causes `/ai/diagnose` to identify the pin mismatch and offer a valid code or wire fix.

---

## Phase 6: Multi-Engine Expansion, MicroPython & Advanced Peripherals
**Goal:** Expand hardware breadth using the `ISimulationEngine` abstraction without rewriting the IDE.

### Deliverables
- **Advanced AVR Peripherals:** I2C (`TWI`) + SSD1306 OLED display, DHT22 sensor, Ultrasonic HC-SR04, Servo motor (`PWM` pulse-width decoding), LCD1602.
- **Second Simulation Engine Adapter:** Integrate `rp2040js` (or ESP32 WASM engine) implementing `ISimulationEngine` to unlock **real MicroPython execution** alongside Arduino C++.
- **Board Switcher:** Enable selecting between Arduino Uno (`avr8`), Arduino Nano/Mega (`avr8`), and Raspberry Pi Pico (`rp2040` + MicroPython) with board-specific Component Registry pinouts.
- **Logic Analyzer / Live Pin Probe (Stretch):** Real-time waveform viewer for digital/PWM signals captured from the simulation worker.

### Exit Criteria
- MicroPython code running on the RP2040 engine toggles real GPIO pins and prints to the Serial Monitor without any mocked Python runtime.
- Switching boards updates pin definitions, compiler target, and simulation engine seamlessly through `ISimulationEngine`.
