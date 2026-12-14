# IOT Codx — System Architecture

> **Platform:** IOT Codx  
> **Scope:** Full-Stack System Design, Modules, Data Flows, APIs, Simulation Abstraction & Security

---

## 1. High-Level System Architecture

**IOT Codx** uses a decoupled three-tier architecture designed around clean boundaries between **Interactive Simulation & IDE UI (Client)**, **Sandboxed Compilation, Auth & AI Services (FastAPI Backend)**, and **Document Persistence (MongoDB)**.

```mermaid
flowchart TB
    subgraph Browser["Client Browser (Next.js + React + TypeScript)"]
        UI["IDE Shell & Panels (shadcn/ui + Tailwind)"]
        Editor["Monaco Code Editor (.ino / .py)"]
        Canvas["Circuit & Breadboard Canvas (React Flow + @wokwi/elements)"]
        Store["Zustand IDE & Circuit Store"]
        Netlist["Client Netlist & ERC Engine"]
        Worker["Web Worker: Simulation Runtime (ISimulationEngine / avr8js)"]

        UI <--> Store
        Editor <--> Store
        Canvas <--> Store
        Store --> Netlist
        Store <--> Worker
    end

    subgraph Mongo["MongoDB (iot_codx)"]
        DBUsers["users & component_templates"]
        DBProjects["projects, project_versions & simulation_sessions"]
    end

    subgraph Backend["FastAPI Service (Python 3.11+)"]
        API["FastAPI Gateway & JWT/bcrypt Auth Middleware"]
        CompileSvc["Compile Orchestrator"]
        DockerSandbox["Ephemeral Docker Sandbox (arduino-cli)"]
        AISvc["AI Co-Pilot Orchestrator"]
        Validator["Server Netlist & Pinout Validator"]
        Registry["Authoritative Component Registry"]

        API --> CompileSvc
        CompileSvc --> DockerSandbox
        API --> AISvc
        AISvc --> Validator
        Validator --> Registry
    end

    LLM["External LLM Provider API (OpenAI / Anthropic / Gemini)"]

    Browser -->|"HTTPS REST / SSE (with FastAPI Bearer JWT)"| API
    API <-->|"PyMongo (MONGODB_URL)"| Mongo
    AISvc <-->|"Structured JSON / Tool Calls"| LLM
```

---

## 2. Frontend vs. Backend Responsibility Separation

| Responsibility | Owner | Rationale |
| :--- | :--- | :--- |
| IDE layout, panels, themes, keyboard shortcuts | **Frontend (Next.js/React)** | Zero-latency interactive workbench |
| Code editing, diagnostics markers, multi-tab state | **Frontend (Monaco Editor)** | Client-side editor UX with server-returned compiler diagnostics |
| Drag-and-drop components, breadboard placement, wire routing | **Frontend (React Flow + `@wokwi/elements`)** | Smooth 60 FPS canvas interaction |
| Deterministic Netlist Resolution & live Electrical Rule Check (ERC) | **Frontend (Shared TS Core)** | Instant feedback while wiring without round-trip latency |
| Instruction-level MCU simulation (`avr8js`, GPIO, Timers, USART, ADC) | **Frontend (Web Worker)** | Real-time pin responsiveness & zero server compute cost per tick |
| Firmware compilation (`arduino-cli` -> `.hex` / `.elf` + parsed errors) | **Backend (FastAPI + Docker)** | Heavyweight toolchain isolated in secure containers |
| AI Hardware & Code Co-Pilot inference | **Backend (FastAPI)** | Protects LLM API keys, enforces rate limits, runs validation |
| Post-generation circuit & pinout verification | **Backend (FastAPI)** | Guarantees AI outputs only reference real components & valid pins |
| User authentication, session tokens, project CRUD & snapshots | **FastAPI (bcrypt + JWT) + MongoDB (PyMongo)** | Centralized backend auth, ObjectId validation & strict owner-scoped repository checks |

---

## 3. Repository & Application Module Structure

A clean, modular workspace layout keeps frontend, backend, and shared contracts unambiguous:

```text
iot-codx/
├── apps/
│   └── web/                          # Next.js (App Router) + TypeScript Frontend
│       ├── src/
│       │   ├── app/                  # Routes: /, /dashboard, /ide/[projectId], /auth
│       │   ├── components/
│       │   │   ├── ui/               # Reusable shadcn/ui primitives
│       │   │   ├── brand/            # IOT Codx logo, emblems, badges
│       │   │   ├── ide/              # TopBar, DockLayout, StatusBar, FileExplorer
│       │   │   ├── editor/           # MonacoWrapper, DiagnosticsMapper
│       │   │   ├── canvas/           # CircuitCanvas, BreadboardNode, ComponentNode, WireEdge
│       │   │   ├── palette/          # ComponentDrawer, Search, PropertyInspector
│       │   │   ├── monitor/          # SerialMonitor, CompilerConsole, ErcPanel
│       │   │   └── copilot/          # AiChatDrawer, PromptToCircuitModal, FixDiffViewer
│       │   ├── simulation/           # Simulation abstraction & Web Worker host
│       │   │   ├── engine.interface.ts
│       │   │   ├── avr8/             # avr8js CPU, GPIO, Timer, USART, ADC bindings
│       │   │   ├── worker/           # simulation.worker.ts + typed message protocol
│       │   │   └── peripherals/      # Component electrical models (LED, Button, Pot, etc.)
│       │   ├── circuit/              # Canonical schema, Netlist solver, ERC rules, Breadboard map
│       │   ├── registry/             # Frontend component definitions + @wokwi/elements mapping
│       │   ├── store/                # Zustand slices (project, editor, circuit, sim, ai)
│       │   └── lib/                  # FastAPI typed auth/project SDK, utilities
│
├── services/
│   └── api/                          # Python FastAPI Backend
│       ├── app/
│       │   ├── main.py               # FastAPI app factory, CORS, lifespan
│       │   ├── core/                 # Config, bcrypt/JWT verifier, rate limiter, logging
│       │   ├── routers/              # health.py, compile.py, ai.py, components.py
│       │   ├── schemas/              # Pydantic v2 models matching canonical circuit JSON
│       │   ├── services/
│       │   │   ├── compiler_service.py     # Build cache, temp workspace prep, stderr parser
│       │   │   ├── docker_runner.py        # Isolated container execution & timeout guard
│       │   │   ├── ai_service.py           # Provider-agnostic LLM client & prompt templates
│       │   │   ├── circuit_validator.py    # Validates AI circuits against Registry & ERC
│       │   │   └── component_registry.py   # Authoritative pinouts, electrical limits, MCUs
│       ├── docker/
│       │   └── arduino-sandbox.Dockerfile  # Hardened image with arduino-cli + AVR core
│       └── tests/                    # Pytest unit & integration tests
│

│
└── docs/                             # Architecture, roadmap, API specs
```

---

## 4. Core Domain Models & Data Architecture

### 4.1 Canonical Circuit Netlist JSON (`diagram.schema.json`)
Both the React Flow canvas, the ERC solver, the simulation runtime, and the AI Co-Pilot operate on a single canonical, versioned JSON representation:

```json
{
  "schemaVersion": "1.0.0",
  "board": {
    "id": "uno-1",
    "type": "arduino-uno",
    "mcu": "atmega328p",
    "clockHz": 16000000
  },
  "components": [
    {
      "id": "bb-1",
      "type": "breadboard-half",
      "position": { "x": 120, "y": 240 },
      "rotation": 0,
      "attrs": {}
    },
    {
      "id": "r-1",
      "type": "resistor",
      "position": { "x": 260, "y": 310 },
      "rotation": 0,
      "attrs": { "valueOhms": 220 },
      "breadboardMount": { "breadboardId": "bb-1", "pins": { "1": "e12", "2": "e16" } }
    },
    {
      "id": "led-1",
      "type": "led",
      "position": { "x": 340, "y": 290 },
      "rotation": 0,
      "attrs": { "color": "cyan", "forwardVoltage": 2.0 },
      "breadboardMount": { "breadboardId": "bb-1", "pins": { "A": "c16", "C": "c17" } }
    }
  ],
  "wires": [
    {
      "id": "w-1",
      "from": { "componentId": "uno-1", "pin": "D13" },
      "to": { "componentId": "bb-1", "pin": "a12" },
      "color": "#00E5FF"
    },
    {
      "id": "w-2",
      "from": { "componentId": "bb-1", "pin": "a17" },
      "to": { "componentId": "uno-1", "pin": "GND.1" },
      "color": "#1E293B"
    }
  ]
}
```

### 4.2 Virtual Breadboard Connectivity Model
A standard half-size virtual breadboard exposes deterministic internal buses:
- **Terminal Strips:** Rows `1..30`, Columns `a..e` (internally shorted per row) and Columns `f..j` (internally shorted per row), separated by the center DIP ravine.
- **Power Rails:** Top `+` / `-` and bottom `+` / `-` horizontal rails.
- **Netlist Resolution Algorithm:**
  1. Build a Union-Find (Disjoint Set) graph over all `(componentId, pinId)` endpoints.
  2. Union internal breadboard tie-points (`a12..e12`, rails, etc.).
  3. Union every `wire` edge `(from -> to)`.
  4. Union component-internal shorts if applicable (e.g., 4-pin tactile pushbutton internal paired legs `1a-1b`, `2a-2b`).
  5. Assign every connected component a deterministic `NetId` and resolve electrical roles (`POWER_5V`, `POWER_3V3`, `GROUND`, `MCU_GPIO`, `PASSIVE_NODE`, `FLOATING`).

### 4.3 Database Collections (MongoDB `iot_codx`)
All user-scoped collections enforce **strict owner checks (`user_id == current_user.id`)** in the FastAPI repositories and BSON `$jsonSchema` validation.

```text
users:               _id, name, email (unique), password_hash (bcrypt), username, bio, preferred_board, created_at
projects:            _id, user_id (ObjectId), project_name, board_type, diagram, source_code, files[], settings, created_at, updated_at
project_versions:    _id, project_id (ObjectId), version_number, diagram, source_code, files_snapshot[], created_at
component_templates: _id, component_name, component_type (unique), pin_definitions[], properties
simulation_sessions: _id, project_id (ObjectId), board_type, status, created_at
```

---

## 5. Scalable Simulation Engine Architecture

To satisfy **Rule 7 (No Fake Simulation)** and **Rule 9 (Scalable Multi-Engine Architecture)**, the frontend never talks directly to `avr8js` from React components. Instead, all simulation runs behind a strict interface inside a Web Worker.

### 5.1 `ISimulationEngine` Contract
```typescript
export type EngineId = 'avr8' | 'rp2040' | 'esp32';

export type PinElectricalLevel =
  | { mode: 'floating' }
  | { mode: 'digital'; high: boolean }
  | { mode: 'pwm'; dutyCycle: number; frequencyHz: number }
  | { mode: 'analog'; voltage: number };

export interface ISimulationEngine {
  readonly engineId: EngineId;
  readonly supportedMcus: readonly string[];

  loadFirmware(artifact: FirmwareArtifact): Promise<void>;
  bindNetlist(netlist: ResolvedNetlist): void;

  step(cyclesOrMicroseconds: number): void;
  setExternalInput(componentId: string, pin: string, value: number | boolean): void;
  writeSerialRx(bytes: Uint8Array): void;

  onPinStateBatch(cb: (updates: Map<string, PinElectricalLevel>) => void): void;
  onSerialTx(cb: (bytes: Uint8Array) => void): void;
  onTelemetry(cb: (stats: SimulationTelemetry) => void): void;

  reset(): void;
  dispose(): void;
}
```

### 5.2 Initial Implementation: `AVR8SimulationEngine`
- Uses `avr8js` (`CPU`, `AVRIOPort`, `AVRTimer`, `AVRUSART`, `AVRADC`, `avrInstruction`) and `intel-hex` to parse the compiled `.hex` into flash memory.
- Maps ATmega328P ports (`portB`, `portC`, `portD`) to physical Arduino Uno pin names (`D0..D13`, `A0..A5`).
- Resolves connected nets each time inputs change (e.g., pressing a virtual pushbutton pulls `D2` LOW or HIGH through the breadboard netlist, updating the MCU `PINx` input register genuinely).
- Emits throttled pin state snapshots (~60 Hz) back to the main thread to update `@wokwi/elements` visual properties (`value`, `brightness`, `pressed`, etc.).

### 5.3 Future Engine Extensibility (Phase 6+)
- **RP2040 (`rp2040js`):** Implements `ISimulationEngine` for Raspberry Pi Pico C++ and MicroPython `.uf2` / flash images.
- **ESP32 (WASM/QEMU):** Can implement `ISimulationEngine` locally via WebAssembly or stream pin/UART events over WebSocket from a dedicated sandboxed runner while keeping the React UI unchanged.

---

## 6. End-to-End Data Flows

### Flow A: Code -> Compile -> Real Simulation
1. User edits `sketch.ino` in Monaco and clicks **Compile & Run**.
2. Frontend runs local **ERC pre-flight** on the current netlist (warns on shorts/floating pins; blocks only fatal short-circuits if configured).
3. Frontend sends `POST /api/v1/compile` with `{ board: "arduino-uno", files: [...] }`.
4. FastAPI `CompilerService` hashes the payload (cache lookup), writes files to an ephemeral temp directory, and launches the hardened `arduino-sandbox` Docker container (`arduino-cli compile --fqbn arduino:avr:uno --output-dir /out`).
5. Backend returns `{ success, hex, diagnostics: [{ file, line, column, severity, message }], stdout, stderr, buildTimeMs }`.
6. On error: Monaco renders red squiggles at exact line/column; Compiler Console displays clean diagnostics.
7. On success: Frontend transfers the Intel HEX string to the Web Worker -> `AVR8SimulationEngine.loadFirmware()` -> simulation loop starts -> `avr8js` executes real instructions -> pin transitions drive `@wokwi/elements` LEDs/peripherals and USART bytes stream to the Serial Monitor.

### Flow B: Prompt -> AI Circuit & Code Generation
1. User enters a prompt in the **AI Co-Pilot** (e.g., *"Build a 2-button LED dimmer using PWM on pin 9"*).
2. Frontend calls `POST /api/v1/ai/generate-circuit` with `{ prompt, board: "arduino-uno" }`.
3. FastAPI `AIService` injects the authoritative **Component Registry** (exact component types, pin IDs, electrical limits) into the LLM system prompt and requests a strict JSON schema response (`{ explanation, files, diagram }`).
4. `CircuitValidator` inspects the returned JSON:
   - Verifies every `component.type` exists in the Registry.
   - Verifies every `wire.from.pin` and `wire.to.pin` is a valid pin on that component/MCU.
   - Runs server-side Netlist & ERC check (e.g., checks for LEDs without series resistors or 5V-GND shorts). If ERC fails, runs up to 1 repair pass with the LLM using the exact ERC error messages.
5. Backend returns the validated circuit + firmware + ERC report.
6. Frontend displays a preview/diff card; clicking **Apply to Workspace** updates Monaco + React Flow atomically.

### Flow C: Wiring Error Detection & Fix Generation
1. User clicks **Diagnose Circuit & Code** (or triggers AI Fix from an ERC error).
2. Frontend sends `{ files, diagram, ercIssues, compilerErrors, serialTail }` to `POST /api/v1/ai/diagnose`.
3. Backend correlates firmware pin references (e.g. `pinMode(9, OUTPUT)`) with actual wired nets (e.g. LED wired to `D10` or reversed anode/cathode) and asks the LLM to produce a structured diagnostic + minimal patch (`codePatch` and/or `circuitPatch`).
4. User reviews the diff in the IDE and accepts or rejects changes cleanly.

---

## 7. Backend REST API Specification (FastAPI v1)

Base path: `/api` (Auth header `Authorization: Bearer <jwt>` required for `/projects`, `/auth/me`, and `/simulation-sessions`; `/health` and `/templates` are public).

| Method | Endpoint | Purpose | Request / Response Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Health & toolchain readiness | Returns `{ status, dockerReady, arduinoCliVersion, llmConfigured }` |
| `GET` | `/api/v1/components` | Authoritative Component Registry | Returns supported boards, MCUs, components, pins, and attribute schemas |
| `POST` | `/api/v1/compile` | Compile Arduino C++ sketch | Req: `{ board, files[] }` -> Res: `{ success, hex?, diagnostics[], stdout, stderr, cached, durationMs }` |
| `POST` | `/api/v1/erc/validate` | Server-side netlist & ERC check | Req: `{ diagram }` -> Res: `{ valid, nets[], issues: [{ severity, code, message, componentIds[] }] }` |
| `POST` | `/api/v1/ai/chat` | Streaming / structured Co-Pilot Q&A | Req: `{ messages[], context: { board, files[], diagram, ercIssues[], compilerErrors[] } }` -> Res: SSE stream or structured `{ reply, codePatches?, circuitPatches? }` |
| `POST` | `/api/v1/ai/generate-circuit` | Prompt-to-circuit + firmware | Req: `{ prompt, board }` -> Res: `{ explanation, files[], diagram, ercReport }` |
| `POST` | `/api/v1/ai/diagnose` | Detect wiring/code mismatches & fix | Req: `{ board, files[], diagram, ercIssues[], compilerErrors[] }` -> Res: `{ rootCauses[], codePatches[], circuitPatches[] }` |

---

## 8. Security & Sandboxing Architecture

1. **Docker Compile Isolation:**
   - Runs as non-root UID inside the container.
   - `--network=none` (blocks SSRF, exfiltration, or downloading remote headers).
   - `--cap-drop=ALL`, `--security-opt=no-new-privileges`.
   - `--memory=512m`, `--cpus=1.0`, `--pids-limit=64`.
   - Ephemeral read-write bind mount for sketch input/output only; cleaned up immediately after build.
   - Hard timeout (`20s`) with container `kill` on expiry.
2. **Input & Path Validation:**
   - Filenames strictly validated against `^[a-zA-Z0-9._-]{1,64}$` (no `..`, `/` or absolute paths).
   - Total source payload size capped (e.g., 256 KB per compile request).
3. **API & Auth Security:**
   - FastAPI verifies HS256 JWT tokens (`JWT_SECRET_KEY`) and supports token revocation on logout.
   - Per-client sliding-window rate limiting on `/compile`, `/ai/*`, and general API endpoints.
   - `MONGODB_URL`, `JWT_SECRET_KEY`, and LLM API keys live strictly in backend environment variables—never exposed to `NEXT_PUBLIC_*`.
4. **Database Security:**
   - Repository authorization checks verify `project.user_id == current_user.id` across projects, version snapshots, and simulation sessions, and reject malformed ObjectIds cleanly (`422`).
