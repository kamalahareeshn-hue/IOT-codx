# IOT Codx — Technology Stack & Dependencies

> **Platform:** IOT Codx  
> **Scope:** Authoritative Frontend, Simulation, Backend, Database, Infrastructure & Developer Dependencies

---

## 1. Stack Summary Matrix

| Layer | Core Technologies | Primary Purpose |
| :--- | :--- | :--- |
| **Frontend Framework** | Next.js (App Router), React, TypeScript (Strict) | SSR shell, routing, modular IDE UI, type safety |
| **Styling & UI System** | Tailwind CSS, `shadcn/ui`, `lucide-react` | Futuristic dark developer IDE theme, accessible primitives |
| **Code Editor** | Monaco Editor (`@monaco-editor/react`) | C++/Arduino & MicroPython editing, error markers, IntelliSense |
| **Circuit Canvas & Parts** | React Flow (`@xyflow/react`), `@wokwi/elements` | Interactive node/wire canvas, realistic electronic components |
| **Client State & Validation** | Zustand, Zod | Reactive IDE/circuit/simulation store & schema validation |
| **Simulation Engine** | `avr8js`, `intel-hex`, Web Workers (Phase 6: `rp2040js`) | Real instruction-level hardware simulation in browser |
| **Backend API** | Python 3.11+, FastAPI, Uvicorn, Pydantic v2 | Stateless REST/SSE API, orchestration, validation |
| **Compilation Toolchain** | Docker Engine + `arduino-cli` (`arduino:avr` core) | Sandboxed, deterministic firmware compilation to `.hex` |
| **AI Co-Pilot Layer** | `httpx` + Provider-agnostic LLM SDK (OpenAI / Anthropic / Gemini) | Real LLM circuit synthesis, diagnostics, and code repair |
| **Database & Auth** | MongoDB (`PyMongo`) + FastAPI Auth (`bcrypt` + `PyJWT`) | User auth, JWT verification, owner-isolated project persistence |

---

## 2. Frontend Dependencies (`apps/web`)

### Core Runtime Packages
- **`next` + `react` + `react-dom`:** App Router architecture separating public landing/auth routes from the client-heavy `/ide/[projectId]` workbench.
- **`typescript`:** Configured with `"strict": true`, `"noUncheckedIndexedAccess": true`, and path aliases (`@/*`).
- **`tailwindcss` + `tailwindcss-animate` + `class-variance-authority` + `clsx` + `tailwind-merge`:** Powers the **IOT Codx** dark design tokens and `shadcn/ui` styling system.
- **`shadcn/ui` (Radix Primitives):** Reusable accessible UI building blocks (Resizable Panels, Tabs, Dialog, Command Palette, Tooltip, Dropdown Menu, Toast, Diff/Sheet drawers).
- **`lucide-react`:** Crisp 1.5px stroke technical iconography matching the IDE aesthetic.

### IDE, Canvas & Hardware Packages
- **`@monaco-editor/react`:** Embeds VS Code's Monaco Editor with custom dark **IOT Codx** theme (`iot-codx-obsidian`), compiler marker diagnostics (`monaco.editor.setModelMarkers`), and multi-tab models.
- **`@xyflow/react` (React Flow v12+):** Powers the pan/zoom dot-grid circuit canvas, custom `<BreadboardNode>` and `<ComponentNode>` renderers, pin-level `<Handle>` connections, and custom orthogonal `<WireEdge>` routing.
- **`@wokwi/elements`:** Web Components (`<wokwi-arduino-uno>`, `<wokwi-led>`, `<wokwi-resistor>`, `<wokwi-pushbutton>`, `<wokwi-potentiometer>`, `<wokwi-ssd1306>`, etc.) wrapped cleanly in typed React components with `ref`/attribute synchronization.
- **`avr8js`:** Real 8-bit AVR CPU, Flash, SRAM, EEPROM, `AVRIOPort`, `AVRTimer`, `AVRUSART`, and `AVRADC` simulation engine.
- **`intel-hex`:** Parses `arduino-cli` Intel HEX output into `Uint8Array` flash memory buffers for `avr8js`.

### State, Persistence & Validation
- **`zustand` (with `immer` / temporal middleware):** Lightweight, high-frequency state management split into isolated slices (`useProjectStore`, `useCircuitStore`, `useSimulationStore`, `useAiStore`) plus undo/redo history for circuit edits.
- **`zod`:** Runtime validation for canonical `diagram.json` schemas, API responses, and component attribute editing.

---

## 3. Backend Dependencies (`services/api`)

### Web & Validation
- **`fastapi`:** Async API framework with automatic OpenAPI docs and dependency injection.
- **`uvicorn[standard]`:** High-performance ASGI server.
- **`pydantic` (v2) + `pydantic-settings`:** Strict request/response schemas mirroring TypeScript's canonical circuit netlist contract and typed environment configuration.
- **`pyjwt[crypto]` + `bcrypt` + `pymongo` + `httpx`:** Issues/verifies FastAPI HS256 JWTs, hashes passwords with bcrypt, persists documents in MongoDB, and calls LLM providers over HTTP.

### Compilation & Sandboxing
- **`docker` (Python Docker SDK) or hardened subprocess CLI wrapper:** Manages ephemeral execution of the `iot-codx/arduino-sandbox` container with security flags (`--network=none`, `--read-only`, `--cap-drop=ALL`, CPU/RAM/PID limits).
- **`arduino-cli` (inside `arduino-sandbox` Docker image):**
  - Pre-installed cores: `arduino:avr` (Phase 1–5).
  - Pre-cached common libraries (e.g., `Servo`, `Wire`, `SPI`, `Adafruit_SSD1306`, `DHT_sensor_library` in later phases) so builds run completely offline inside `--network=none` containers.

### AI Co-Pilot Orchestration
- **Provider-Agnostic LLM Adapter (`app/services/ai_service.py`):**
  - Supports **OpenAI (`openai`)**, **Anthropic (`anthropic`)**, or **Google Gemini (`google-genai`)** via a unified `LLMProvider` protocol using Structured Outputs / JSON Schema mode.
  - Strictly requires valid server-side API credentials; returns explicit `503 AI_NOT_CONFIGURED` if no provider key is set (zero fake fallback responses).

---

## 4. Database & Authentication (MongoDB + FastAPI)

- **MongoDB (`iot_codx`):** Stores `users`, `projects`, `project_versions`, `component_templates`, and `simulation_sessions` with `$jsonSchema` validation and indexes managed by `backend/app/database/mongodb.py`.
- **FastAPI JWT + bcrypt Auth:** Email/password registration and login issuing HS256 JWTs verified on protected routes.
- **Owner Authorization:** Repositories verify `user_id == current_user.id` across project CRUD, snapshots, and sessions.

---

## 5. Development & Build Tooling

| Tool | Scope | Purpose |
| :--- | :--- | :--- |
| **Node.js >= 20 LTS & pnpm** | Frontend | Package management, Next.js build & scripts |
| **Python >= 3.11 & `uv` (or `pip`/`venv`)** | Backend | Fast dependency resolution & virtual environments |
| **Docker Engine / Docker Desktop** | Backend / Sandbox | Builds and runs `arduino-sandbox` compile containers |
| **MongoDB Community Server & Compass** | Database | Local document database & GUI inspection |
| **ESLint + Prettier** | Frontend | Code formatting and React/TS static checks |
| **Vitest + React Testing Library** | Frontend Unit Tests | Netlist solver, ERC rules, `AVR8SimulationEngine` tests |
| **Playwright** | End-to-End Tests | IDE flows: edit -> compile -> run -> wire -> save |
| **Ruff + Mypy + Pytest** | Backend QA | Python linting, static typing, compile/validator API tests |

---

## 6. Environment Configuration Contract

> **Security Rule:** Secrets (`MONGODB_URL`, `JWT_SECRET_KEY`, `LLM_API_KEY`) are strictly backend-only and must never use the `NEXT_PUBLIC_` prefix.

### Frontend (`apps/web/.env.local`)
```env
NEXT_PUBLIC_APP_NAME="IOT Codx"
NEXT_PUBLIC_API_BASE_URL="http://localhost:8000"
```

### Backend (`backend/.env`)
```env
APP_ENV="development"
CORS_ORIGINS="http://localhost:3000"
MONGODB_URL="mongodb://localhost:27017"
MONGODB_DATABASE="iot_codx"
JWT_SECRET_KEY="<jwt-secret-key>"
JWT_ALGORITHM="HS256"
DOCKER_COMPILE_IMAGE="iot-codx/arduino-sandbox:latest"
COMPILE_TIMEOUT_SECONDS=20
COMPILE_MEMORY_LIMIT="512m"
LLM_PROVIDER="gemini" # "openai" | "anthropic" | "gemini"
LLM_MODEL="gemini-2.5-pro"
LLM_API_KEY="<provider-api-key>"
```
