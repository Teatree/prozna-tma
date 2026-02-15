# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Prozna** is a Next.js application that integrates Polymarket's CLOB Client and Builder Relayer Client for gasless trading with builder order attribution. It uses Thirdweb for web2-style authentication and non-custodial wallet provisioning, allowing users to trade prediction markets through a Gnosis Safe Proxy Wallet.

The application features:
- Email-based authentication via Thirdweb (no browser extension required)
- Automatic EOA wallet provisioning
- Gnosis Safe Proxy deployment for gasless trading
- Token approvals for CTF contracts and exchanges
- Market browsing with price charts and order books
- Position management and order tracking
- Admin dashboard for event exploration
- Geoblocking for restricted regions

## Commands

### Development
```bash
npm run dev          # Start Next.js development server on http://localhost:3000
npm run build        # Build production bundle
npm run start        # Start production server
```

### Testing
```bash
npm test             # Run all tests with Vitest
npm run test:watch   # Run tests in watch mode
```

### Code Quality
```bash
npm run lint         # Run ESLint
```

## Architecture

### Provider Hierarchy

The application uses a nested provider structure (see `src/providers/index.tsx`):

```
ConvexClientProvider (Convex backend)
  └─ WalletProvider (Thirdweb + viem + ethers adapters)
      └─ QueryProvider (@tanstack/react-query)
          └─ TradingProvider (Trading session management)
```

**Key providers:**
- `ConvexClientProvider`: Convex backend connection for admin authentication
- `WalletProvider`: Manages Thirdweb authentication, creates viem `WalletClient` and ethers5 `JsonRpcSigner` adapters, auto-connects on page refresh
- `WalletContext`: Exposes `eoaAddress`, `walletClient`, `publicClient`, `ethersSigner`, `isReady`, `authenticated`, `isConnecting`
- `TradingProvider`: Manages trading session lifecycle and exposes CLOB client
- `QueryProvider`: React Query configuration for API state management

### Trading Session Lifecycle

The trading session is orchestrated by `useTradingSession` hook and consists of:

1. **Initialize RelayClient** (`useRelayClient`) - Creates client with builder config for Safe operations
2. **Derive Safe Address** (`useSafeDeployment`) - Deterministic address from EOA
3. **Deploy Safe** - First-time users only, gasless deployment
4. **Get User API Credentials** (`useUserApiCredentials`) - Derive existing or create new credentials (stored in localStorage)
5. **Set Token Approvals** (`useTokenApprovals`) - Batch approval for USDC.e (4 spenders) and outcome tokens (3 operators)
6. **Initialize CLOB Client** (`useClobClient`) - Authenticated client with builder attribution

**Session states:** `idle` → `checking` → `deploying` → `credentials` → `approvals` → `complete`

Session data is persisted to localStorage and restored on page refresh.

### Token Approvals

Required approvals before trading (see `utils/approvals.ts`):

**ERC-20 (USDC.e):**
- CTF Contract: `0x4d97dcd97ec945f40cf65f87097ace5ea0476045`
- CTF Exchange: `0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E`
- Neg Risk CTF Exchange: `0xC5d563A36AE78145C45a50134d48A1215220f80a`
- Neg Risk Adapter: `0xd91E80cF2E7be2e162c6513ceD06f1dD0dA35296`

**ERC-1155 (Outcome Tokens):**
- CTF Exchange, Neg Risk CTF Exchange, Neg Risk Adapter (same addresses)

All approvals are executed in a single batch transaction via `relayClient.execute()`.

### API Routes

All Polymarket API interactions go through Next.js API routes in `src/app/api/polymarket/`:

- `sign/route.ts` - Remote HMAC signature generation for builder credentials (keeps secrets server-side)
- `markets/route.ts` - Fetch markets data
- `events/route.ts` - Fetch events data
- `events/[slug]/route.ts` - Fetch single event by slug
- `top-holders/route.ts` - Fetch top 25 holders for a market
- `trade-history/route.ts` - Fetch trade history for a market
- `market-activity/route.ts` - Fetch all activity (trades) for a market
- `prices-history/route.ts` - Fetch price history for charting
- `categories/route.ts` - Fetch market categories
- `positions/route.ts` - Fetch user positions
- `market-by-token/route.ts` - Fetch market by token ID
- `comments/route.ts` - Fetch market comments

### Market Page (Event Detail Page)

Located at `/events/[slug]`, powered by the Dashboard component (`src/components/MarketPage/Dashboard/index.tsx`).

**Key components:**
- `Dashboard` - Main orchestrator, manages state flow between all components
- `EventHeader` - Event title, description, metadata
- `PriceChart` - Time-series price chart for selected market (Recharts)
- `OverviewChart` - Overview chart showing all markets' probabilities (conditionally displayed)
- `MarketsList` - List of markets with mini-charts and trade buttons
- `TradingInterface` - Order entry panel (Buy/Sell, Limit/Market orders)
- `OrderBook` - Live order book with bid/ask spread
- `CommentSection` - Market comments and top holders tab
- `RelatedMarkets` - Related markets suggestions
- `Notification` - Toast notifications for order status

**Event Classification** (determines Overview chart visibility):
- Single yes/no market → hide Overview
- Single market with outcomes → show Overview
- Multiple markets where probabilities sum ≈100% (±3%) → show Overview (e.g., election candidates)
- Multiple markets, probabilities don't sum to 100% → hide Overview

**Esports "vs" Detection**: Markets with " vs " in the title are classified as head-to-head and grouped accordingly.

### Admin Dashboard

Admin-only section at `/admin` protected by Convex authentication:
- `/admin/login` - Email/password login (uses Convex Auth)
- `/admin/explore` - Browse and filter all Polymarket events
- `/admin/events` - Admin event management

Authentication uses `@convex-dev/auth` with custom schema in `convex/schema.ts`.

### Geoblocking

The application implements geoblocking to prevent access from restricted regions (see `useGeoblock` hook):
- Uses Polymarket's geoblock API to check user location
- Displays banner if user is in blocked region
- Disables trading functionality but allows market viewing
- Check is performed on wallet connection

## Key Patterns

### Remote Signing

Builder credentials are stored server-side in environment variables and accessed via `/api/polymarket/sign`:

```typescript
// Client-side usage
const builderConfig = new BuilderConfig({
  remoteBuilderConfig: {
    url: "/api/polymarket/sign",
  },
});
```

The API route generates HMAC signatures using builder secret, preventing exposure of credentials to the client.

**Security Note**: The reference implementation exposes builder API key + passphrase to client. For production, use proxy pattern or auth token validation.

### Adapter Pattern

The app uses adapters to convert between Thirdweb, viem, and ethers5:

```typescript
// Thirdweb → viem WalletClient
const walletClient = viemAdapter.walletClient.toViem({
  client: thirdwebClient,
  chain: thirdwebPolygonWithRpc,
  account: activeAccount,
});

// Thirdweb → ethers5 Signer (for CLOB/Relay clients)
const signer = await ethers5Adapter.signer.toEthers({
  client: thirdwebClient,
  chain: thirdwebPolygonWithRpc,
  account: activeAccount,
});
```

### React Query Patterns

React Query is used for all API state management with consistent patterns:

```typescript
// Custom hook pattern
export default function useMarkets() {
  return useQuery({
    queryKey: ["markets"],
    queryFn: async () => {
      const response = await fetch("/api/polymarket/markets");
      return response.json();
    },
    staleTime: 60000, // 1 minute
  });
}
```

Common query keys:
- `["markets"]` - All markets
- `["events"]` - All events
- `["event", slug]` - Single event
- `["positions", safeAddress]` - User positions
- `["orders", safeAddress]` - Active orders

### Polling for Real-time Data

Order book and market data use polling (see `utils/polling.ts`):

```typescript
useQuery({
  queryKey: ["orderbook", tokenId],
  queryFn: () => fetchOrderbook(tokenId),
  refetchInterval: 5000, // Poll every 5 seconds
});
```

## Environment Variables

Required in `.env.local`:

```bash
# Polygon RPC endpoint
NEXT_PUBLIC_POLYGON_RPC_URL=your_polygon_rpc_url

# Thirdweb Client ID (from thirdweb.com dashboard)
NEXT_PUBLIC_THIRDWEB_CLIENT_ID=your_thirdweb_client_id

# Builder credentials (from polymarket.com/settings?tab=builder)
POLYMARKET_BUILDER_API_KEY=your_builder_api_key
POLYMARKET_BUILDER_SECRET=your_builder_secret
POLYMARKET_BUILDER_PASSPHRASE=your_builder_passphrase

# Convex (for admin authentication)
NEXT_PUBLIC_CONVEX_URL=your_convex_url
CONVEX_SITE_URL=your_site_url
```

## Testing

Tests use Vitest with Node environment. Most tests are component-level unit tests.

Test files are colocated with components in `__tests__` directories:
- `src/components/MarketPage/**/__tests__/` - Market page component tests
- `src/app/api/polymarket/**/__tests__/` - API route tests

Run specific test file:
```bash
npx vitest run src/components/MarketPage/PriceChart/__tests__/chartConfig.test.ts
```

## Important Constants

**Polymarket APIs** (`src/constants/api.ts`):
- CLOB API: `https://clob.polymarket.com`
- Relayer: `https://relayer-v2.polymarket.com/`
- Gamma API: `https://gamma-api.polymarket.com`

**Token Addresses** (`src/constants/tokens.ts`):
- USDC.e: `0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174`
- CTF Contract: `0x4d97dcd97ec945f40cf65f87097ace5ea0476045`

**Network**: All operations use Polygon mainnet (chain ID: 137)

## Common Pitfalls

1. **Safe Address vs EOA Address**: Always use the Safe address (not EOA) for balance checks, positions, and orders. The Safe is the "funder" address that holds USDC and outcome tokens.

2. **Session Persistence**: Trading session data is stored in localStorage. If session becomes stale, call `endTradingSession()` to clear and reinitialize.

3. **Signature Type**: When creating CLOB client, use `signatureType = 2` for EOA associated to Gnosis Safe proxy.

4. **Approval Persistence**: Token approvals persist on-chain across sessions. Always check `checkAllTokenApprovals()` before calling `setAllTokenApprovals()`.

5. **Auto-connect Loading**: Use `isConnecting` from WalletContext (not just `connectionStatus === "connecting"`) to properly handle session restoration on page refresh. This prevents flashing "$0" balances.

6. **Remote Signing Path**: The builder config remote signing URL is `/api/polymarket/sign` (relative path), not an absolute URL.

7. **Order Placement**: Orders require both API credentials AND a complete trading session (Safe deployed + approvals set). Credentials alone can only view/cancel orders.

## Development Workflow

1. **Start development server**: `npm run dev`
2. **Connect wallet**: Click "Connect Wallet" and authenticate via Thirdweb
3. **Initialize trading session**: Click "Initialize Trading Session" button
4. **Wait for session completion**: Safe deployment → credentials → approvals
5. **Browse markets**: Navigate to `/admin/explore` or use home page
6. **Open market**: Click on event to view detail page at `/events/[slug]`
7. **Place orders**: Use Trading Interface to buy/sell positions

## Key Dependencies

- `@polymarket/clob-client` - Order placement, API credentials
- `@polymarket/builder-relayer-client` - Safe deployment, approvals, CTF operations
- `@polymarket/builder-signing-sdk` - HMAC signature generation
- `thirdweb` - Authentication, embedded wallets
- `viem` - Ethereum interactions, RPC calls
- `ethers` v5 - Wallet signing (required by CLOB/Relay clients)
- `@tanstack/react-query` - Server state management
- `recharts` - Price charting
- `convex` - Backend for admin authentication
- `next` 16.1 - React framework (with React 19)

## Path Aliases

TypeScript path alias `@/*` maps to `./src/*` (configured in `tsconfig.json`).
