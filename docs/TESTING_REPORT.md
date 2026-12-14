# IOT Codx — Testing Report (MongoDB & FastAPI Stack)

**Report Date:** 2026-12-12  
**Test Environment:** Windows host (Node.js v24.19.0, Python 3.13.15). Note: `docker`, `arduino-cli`, live MongoDB Community Server (`localhost:27017`), and live LLM API keys are not provisioned on this local host, so external Docker/LLM/MongoDB persistence layers were exercised with deterministic test doubles in automated tests and probed live in unconfigured/offline states.

---

## 1. Automated Frontend Test Suite (`Vitest`)

Command: `npm run test --workspace=@iot-codx/web`  
Result: **7 test files passed, 29 tests passed (0 failed, 0 skipped)** in 1.65s.

| Test Suite | Tests | Scope Verified |
| :--- | :---: | :--- |
| `src/features/circuit-editor/__tests__/circuit-designer.test.ts` | 4 | Component add/move/attrs, compatible wiring, power-ground short rejection, duplicate wire prevention, wire color edit, cascade delete, Undo/Redo |
| `src/features/circuit-editor/__tests__/diagram-system.test.ts` | 4 | Validation of all 3 sample `diagram.json` files, duplicate component ID rejection, pin ref validation, invalid connection detection, import parsing, `applyDiagramPatch`, undoable `IMPORT_DIAGRAM` |
| `src/features/code-editor/__tests__/code-editor.test.ts` | 3 | File create/rename/delete, entrypoint protection, tab open/close, C++/Python deterministic formatting, code reset, `CompileRequestPayload` builder |
| `src/features/ai-copilot/__tests__/ai-copilot.test.ts` | 2 | Confirmation gating (`isMajorAiChange`), client-side defense-in-depth short skipping, `update_code` file patching, Undo/Redo preservation |
| `src/features/simulation/__tests__/avr8-engine.test.ts` | 3 | Real ATmega328P machine code execution on `avr8js` toggling `D13` HIGH/LOW, tight toggle loop, netlist-driven LED lighting |
| `src/features/simulation/__tests__/component-behaviors.test.ts` | 10 | Board engine factory (`Arduino Uno` supported; `ESP32` & `ESP32-C3` throw `UnsupportedSimulationEngineError`), LED + Resistor + ERC, RGB LED, Pushbutton (`PIND`), Potentiometer (`AVRADC`), Buzzer frequency, Servo PWM angle, HC-SR04 `TRIG`->`ECHO`, DHT22 start handshake, SSD1306 (`0x3C`) & LCD1602 (`0x27`) I2C buffers |
| `src/lib/__tests__/mongo-api-client.test.ts` | 3 | 24-hex MongoDB ObjectId validation, `BackendProjectRecord` mapping to IDE `LocalProject` + `DiagramJsonV1`, FastAPI `/api/auth/register`, `/api/auth/login`, `/api/projects` Bearer JWT client calls (with stubbed `fetch`) |

---

## 2. Frontend Static Typecheck & Production Build

- **`npm run typecheck:web` (`tsc --noEmit`):** Passed with exit code `0` (strict mode, zero TypeScript errors).
- **`npm run build:web` (`next build`, Next.js 15.5.29):** Compiled cleanly and generated all 16 App Router routes with exit code `0`.

---

## 3. Automated Backend Test Suite (`Pytest`)

Command: `.\.venv\Scripts\pytest.exe -v` (in `backend/`)  
Result: **20 tests passed (0 failed, 0 skipped)** in 10.15s.

| Test Module | Tests | Scope Verified (incl. Mock Scope) |
| :--- | :---: | :--- |
| `tests/test_health.py` | 2 | `/api/health` & `/api/v1/health` capability reporting (`mongodb_configured`, `mongodb_connected`, `auth_configured`), zero secret exposure |
| `tests/test_validate_api.py` | 2 | `POST /api/validate` against `blink-led.diagram.json`, duplicate ID & power-ground short rejection |
| `tests/test_compile_api.py` | 6 | Hardened `docker run` flags (`--network none`, `--read-only`, `--cap-drop ALL`, `--security-opt no-new-privileges`, `--user 1000:1000`, `--memory`, `--cpus`, `--pids-limit`), `422` on unsupported board, `422` on path traversal/bad extensions; **mocked `DockerCompilerRunner` subclasses** verifying success `.hex`, GCC diagnostic parsing (`line=4, col=3`), timeout (`COMPILE_TIMEOUT`), and `COMPILER_UNAVAILABLE` |
| `tests/test_ai_copilot.py` | 5 | Honest `AI_NOT_CONFIGURED` when unconfigured; **real deterministic `CircuitDebugger`** detecting `I2C_PINS_SWAPPED`, `MISSING_POWER_CONNECTION`, `MISSING_GROUND_CONNECTION`, `MISSING_LED_RESISTOR`; **mocked `FakeLLMProvider`** verifying all 5 AI capabilities and rejection of invented pins & shorts |
| `tests/test_mongodb_auth_and_storage.py` | 2 | Collection schema validators (`users`, `projects`, `project_versions`, `component_templates`, `simulation_sessions`) & template seeding; **PyMongo-compatible `FakeDatabase` + real `bcrypt` & `PyJWT`** verifying registration (`409` duplicate), login (`401` invalid password), JWT `/api/auth/me`, logout token revocation (`401` post-logout), project CRUD + `diagram` + `source_code`, version snapshot/restore, simulation sessions, cascade deletes, and strict cross-user `403` isolation |
| `tests/test_security_hardening.py` | 3 | Security headers (`nosniff`, `DENY`, `no-store`), CORS wildcard stripping with credentials, sliding-window rate limiter enforcing `429 Too Many Requests` |

---

## 4. Live Server HTTP Probes (`uvicorn` on port `8095`)

- `GET /api/health` -> `200` (`mongodb_configured=True`, `mongodb_connected=False`, `auth_configured=False`)
- `POST /api/auth/register` -> `503 MongoDB server is unreachable. Start MongoDB Community Server and verify MONGODB_URL.`
- `GET /api/templates` -> `503 MongoDB server is unreachable. Start MongoDB Community Server and verify MONGODB_URL.`
- `GET /api/projects` (unauthenticated) -> `401 Authentication required. Provide Authorization: Bearer <token>.`

---

## 5. Readiness Verdict

- **Application Codebase Readiness:** All implemented unit, integration, typecheck, build, security, and live HTTP fallback probes pass after removing Supabase and migrating to MongoDB + FastAPI JWT auth.
- **Local / Production Cutover Prerequisites:** Before testing persistence in **MongoDB Compass** or deploying live, run smoke checks after provisioning: (1) MongoDB Community Server / Atlas (`MONGODB_URL`, `MONGODB_DATABASE`, `JWT_SECRET_KEY`), (2) Docker + `iot-codx/arduino-sandbox:latest` on the backend host, and (3) `LLM_PROVIDER` + `LLM_API_KEY`.
