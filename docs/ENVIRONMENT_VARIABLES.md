# IOT Codx — Environment Variable Guide

> **Security Rule:** Never prefix private secrets with `NEXT_PUBLIC_`. Any `NEXT_PUBLIC_*` variable is embedded into client browser bundles.

---

## 1. Public Variables (`apps/web/.env.local`)

| Variable | Required | Exposure | Example / Description |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_NAME` | Optional | Public (Browser) | `IOT Codx` |
| `NEXT_PUBLIC_API_BASE_URL` | Optional | Public (Browser) | Empty string (`""`) for same-origin Next.js `/api/*` routes |

---

## 2. Server-Only Variables (`apps/web/.env.local` — never prefixed with `NEXT_PUBLIC_`)

| Variable | Required | Sensitivity | Default / Description |
| :--- | :--- | :--- | :--- |
| `MONGODB_URL` | Yes | **SECRET** | `mongodb://localhost:27017` or MongoDB Atlas URI |
| `MONGODB_DATABASE` | Yes | Internal | `iot_codx` |
| `JWT_SECRET_KEY` | Yes (for Auth & Projects) | **SECRET** | Random secret string for signing HS256 JWT tokens |
| `JWT_ALGORITHM` | Optional | Internal | `HS256` |
| `JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | Optional | Internal | `1440` (24 hours) |
| `DOCKER_COMPILE_IMAGE` | Optional | Internal | `iot-codx/arduino-sandbox:latest` |
| `COMPILE_TIMEOUT_SECONDS` | Optional | Internal | `20` |
| `LLM_PROVIDER` | Optional (for generative AI) | Internal | `openai`, `anthropic`, or `gemini` |
| `LLM_MODEL` | Optional | Internal | e.g. `gpt-4o-mini`, `claude-3-5-sonnet-latest`, `gemini-2.5-flash` |
| `LLM_API_KEY` | Optional (for generative AI) | **SECRET** | Provider API key |
