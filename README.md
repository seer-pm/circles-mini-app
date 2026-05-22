# Circles Markets (Seer mini-app)

Embedded **Circles mini-app** for prediction markets on [Seer](https://seer.pm), collateralized with **Circles CRC (s-gCRC)** on Gnosis. Built for [circles/garage](https://garage.aboutcircles.com).

## Features

- **Home** — Circles factory markets (s-gCRC collateral via `configureCollateral('circles')`)
- **Market detail** — outcomes, charts, and on-chain trading via `@seer-pm/react`
- **Embedded wallet** — `@aboutcircles/miniapp-sdk` inside the Circles host iframe
- **Local dev** — ConnectKit + WalletConnect when not in the mini-app iframe

## Tech stack

| Layer | Packages |
|-------|----------|
| UI | React 18, React Router, Tailwind CSS |
| Build | Vite, TypeScript |
| Protocol | `@seer-pm/sdk`, `@seer-pm/react` (Circles collateral profile) |
| Circles | `@aboutcircles/miniapp-sdk`, `@aboutcircles/sdk` |
| Wallet | wagmi v3, viem v2, ConnectKit (dev only) |

## Prerequisites

- Node.js 22+
- Yarn 1.x

## Getting started

```bash
yarn install
cp .env.example .env
yarn dev
```

Open [http://localhost:5173](http://localhost:5173) — use **ConnectKit** to connect a wallet (standalone dev).

### Embedded testing (Circles host)

1. Clone [aboutcircles/CirclesMiniapps](https://github.com/aboutcircles/CirclesMiniapps) and follow its README (HTTPS / mkcert).
2. Add an entry to `static/miniapps.json` pointing at your dev URL (see [`docs/miniapps.registry.example.json`](docs/miniapps.registry.example.json)).
3. Run `yarn dev` for this app and open it from the host UI.

Inside the iframe, the host provides the wallet; ConnectKit is not used.

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_REOWN_PROJECT_ID` | Dev only (ConnectKit) | Reown / WalletConnect project ID |
| `VITE_GNOSIS_RPC_URL` | No | Custom Gnosis RPC (receipt polling for embedded txs) |

## Scripts

| Command | Description |
|---------|-------------|
| `yarn dev` | Vite dev server |
| `yarn build` | Typecheck + production build |
| `yarn preview` | Preview `dist/` |
| `yarn lint` | ESLint |

## Circles-only collateral

At startup, `configureCollateral('circles')` is called in [`src/config/seer.ts`](src/config/seer.ts). The UI does not expose sDAI, xDAI, or other collateral tokens.

## Deploy & garage

1. `yarn build` and host `dist/` (SPA: `public/_redirects` for Netlify).
2. Register the live URL at [garage.aboutcircles.com/register](https://garage.aboutcircles.com/register).
3. Optional: PR to CirclesMiniapps `miniapps.json` using the example registry entry.

## License

[MIT](LICENSE)
