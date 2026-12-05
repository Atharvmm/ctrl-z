# RECLAIM — Technical Implementation and Integration Plan

**Goal:** Build an AI-powered purchase-protection and subscription-recovery platform with meaningful Web3 integrations.

The hackathon MVP is a controlled ecosystem with three participants: a customer, a merchant, and an AI recovery agent. This avoids depending on commercial agreements with existing subscription providers before the product can be demonstrated.

## 1. What are we building?

### Protected Checkout
Customers pay merchants through escrow. If the merchant fails to fulfil agreed conditions, customers can recover their money.

### Recovery Marketplace
Customers resell unused, merchant-authorized subscription access. AI agents find buyers and negotiate prices.

Both features use the same underlying purchase protocol, so they feel like one product rather than two separate applications.

## 2. System architecture

```text
Customer          Merchant          AI Agent
   \\                |                /
    \\               |               /
          RECLAIM Frontend
       Next.js · TypeScript
                  |
             FastAPI
      Authentication · APIs
       Transaction coordination
                  |
       +----------+----------+
       |                     |
   Gemini AI              Supabase
 Recovery agents       PostgreSQL/Auth
       |                     |
       +----------+----------+
                  |
         Web3 Integration
       +----------+----------+
       |          |          |
    Hedera       ENS      Uniswap
   Escrow &    Identity   Optional
  ownership   discovery    swaps
```

## 3. Technology stack

| Component | Technology |
|---|---|
| Frontend | Next.js, TypeScript |
| Styling | Tailwind CSS, shadcn/ui |
| Backend | Python, FastAPI |
| AI | Gemini API with function calling |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Smart contracts | Solidity, OpenZeppelin |
| Contract deployment | Hardhat |
| Blockchain | Hedera Testnet |
| Blockchain interaction | ethers.js |
| Agent identity | ENS, Sepolia |
| Currency conversion | Uniswap |
| Wallet integration | wagmi, viem |
| Deployment | Vercel + Railway |

This stack supports a fast MVP without requiring the team to learn a completely new framework.

## 4. Hedera integration — Financial infrastructure

Hedera is where we deploy smart contracts, hold funds, issue subscription entitlements, and execute settlements.

### Step 1: Set up blockchain environment

Create a Hedera testnet account, obtain test HBAR, and configure Hardhat.

| Configuration | Value |
|---|---|
| Network | Hedera Testnet |
| Chain ID | 296 |
| Currency | Test HBAR |
| Explorer | [HashScan](https://hashscan.io/testnet) |
| Developer tools | [Hedera Developer Portal](https://hedera.com/developer-tooling/) |

Hedera supports Solidity, Hardhat, ethers.js, and OpenZeppelin, allowing familiar Ethereum development tooling.

### Step 2: Develop three smart contracts

#### `PurchaseEscrow.sol`
Handles protected payments and refunds.

```solidity
createPurchase()
fundPurchase()
confirmDelivery()
raiseDispute()
claimTimeoutRefund()
releasePayment()
```

Ensures that the merchant receives payment only under agreed conditions.

#### `PurchaseToken.sol`
Creates digital ownership records for eligible subscriptions.

```solidity
issueEntitlement()
verifyOwnership()
authorizeTransfer()
transferEntitlement()
revokeEntitlement()
```

Use a restricted ERC-721 implementation with expiration and merchant authorization.

#### `RecoveryMarketplace.sol`
Manages subscription resale and agent commissions.

```solidity
createListing()
submitOffer()
acceptOffer()
fundResale()
confirmTransfer()
settleResale()
cancelExpiredSale()
```

Prevents double-selling and coordinates payment with access reassignment.

### Step 3: Connect frontend to Hedera

Install packages:

```bash
npm install ethers wagmi viem @tanstack/react-query
```

Create a blockchain service that connects to deployed contracts:

```typescript
import { ethers } from "ethers";

const provider = new ethers.JsonRpcProvider(
  process.env.HEDERA_RPC_URL
);

const escrow = new ethers.Contract(
  process.env.ESCROW_CONTRACT_ADDRESS!,
  escrowABI,
  provider
);
```

Read purchase status through the provider. For customer transactions, connect the user's wallet signer rather than using a shared backend private key.

### Step 4: Demonstrate a protected payment

1. Customer deposits 100 HBAR into escrow.
2. Funds remain locked while fulfilment is pending.
3. Guardian AI checks delivery status.
4. If the deadline expires without qualifying delivery evidence, it requests a refund.
5. The contract independently verifies eligibility and returns 100 HBAR, excluding network fees.

The AI initiates the refund transaction, but the smart contract independently verifies whether the refund is permitted.

**Prize relevance:** The recovery agent can earn transaction commissions, pay for verification services, and maintain a verifiable profit-and-loss ledger on Hedera.

## 5. ENS integration — Agent identity and discovery

Rather than creating a centralized directory of AI agents, register agents through ENS.

### Step 1: Register an ENS name

Use the ENS application on a supported network and register an available parent name.

Illustrative names (availability unverified):

- `guardian.reclaim.eth` — purchase protection
- `broker.reclaim.eth` — subscription resale
- `auditor.reclaim.eth` — entitlement verification

### Step 2: Store agent capabilities in ENS records

Each agent publishes service details as text records:

```json
{
  "description": "Autonomous subscription recovery agent",
  "agent.endpoint": "https://api.example.com/agents/broker",
  "agent.capabilities": "resale,negotiation",
  "agent.payment.chain": "296",
  "agent.payment.address": "0x...",
  "agent.fee.bps": "200"
}
```

These are proposed application-specific records, not official standardized agent fields. ENS supports arbitrary key-value text records.

### Step 3: Implement agent discovery

```typescript
import { createPublicClient, http } from "viem";
import { sepolia } from "viem/chains";
import { normalize } from "viem/ens";

const client = createPublicClient({
  chain: sepolia,
  transport: http(process.env.SEPOLIA_RPC_URL)
});

const endpoint = await client.getEnsText({
  name: normalize("broker.reclaim.eth"),
  key: "agent.endpoint"
});

const paymentAddress = await client.getEnsText({
  name: normalize("broker.reclaim.eth"),
  key: "agent.payment.address"
});
```

Use an ENSv2-compatible version of viem and verify the resolver deployment on your chosen network. ENS documentation recommends compatible libraries for Universal Resolver integration.

### Step 4: Make agents communicate

An external buyer agent should be able to:

- Resolve RECLAIM broker's ENS name.
- Discover its service endpoint.
- Retrieve available subscriptions.
- Submit an offer.
- Discover the correct Hedera payment address.
- Execute an authorized transaction.

ENS resolution happens on Ethereum, while financial settlement happens on Hedera. Reading identity information across networks does not require bridging funds.

**Documentation:** [ENS Developer Docs](https://docs.ens.domains/)

## 6. Uniswap integration — Currency conversion

Uniswap allows users to convert recovered funds into supported cryptocurrency.

Important architectural note: Hedera is not currently listed as a supported network in the Uniswap Trading API. Supported testnets include Ethereum Sepolia, Base Sepolia, and Unichain Sepolia.

Implement an optional Ethereum-compatible settlement route rather than implying Uniswap directly converts Hedera balances.

### Suggested flow

- **Hedera route:** Pay in HBAR → Hedera escrow (primary settlement route).
- **Sepolia route:** Pay in test ETH → Uniswap swap → supported test token → Sepolia escrow.

### Step 1: Obtain a Uniswap API key

Register at [Uniswap Developer Platform](https://developers.uniswap.org/).

Store the API key in backend environment variables.

### Step 2: Create a swap quotation service

```python
import os
import httpx

async def get_swap_quote(payload: dict):
    async with httpx.AsyncClient() as client:
        response = await client.post(
            "https://trade-api.gateway.uniswap.org/v1/quote",
            headers={
                "x-api-key": os.environ["UNISWAP_API_KEY"],
                "Content-Type": "application/json"
            },
            json=payload
        )

        response.raise_for_status()
        return response.json()
```

### Step 3: Execute the swap

The integration checks token allowances, requests a quote, obtains any required Permit2 authorization, builds the transaction, and requests the wallet's signature before broadcasting it.

The AI agent can evaluate whether a swap is worthwhile based on expected output, fees, and authorized slippage.

### Step 4: Connect it to checkout

Deploy the same escrow contract on Sepolia. After a successful swap, the user can fund that network's escrow using the received token.

Each purchase must have one authoritative settlement network to prevent duplicate refunds or conflicting ownership.

**Documentation:** [Uniswap Integration Guide](https://developers.uniswap.org/docs/trading/swapping-api/start-building/integration-guide)

Uniswap should be the last integration implemented because it requires additional deployment, testing, and available testnet liquidity.

## 7. Build the AI recovery engine

Implement two functional AI agents for the initial version.

### Guardian Agent
Monitors purchases, checks delivery deadlines, and initiates eligible refunds.

### Broker Agent
Finds buyers, evaluates offers, negotiates, and initiates subscription resale.

Use Gemini function calling to give each agent access to controlled backend functions.

| Agent tool | Function |
|---|---|
| `get_purchase_status` | Reads smart contract state |
| `check_refund_eligibility` | Evaluates deterministic refund rules |
| `request_refund` | Submits permitted refund transaction |
| `get_subscription_value` | Calculates remaining subscription value |
| `find_buyers` | Searches available buyer agents |
| `negotiate_offer` | Negotiates subscription price |
| `resolve_agent_identity` | Retrieves ENS records |
| `settle_sale` | Initiates authorized marketplace settlement |
| `get_swap_quote` | Retrieves Uniswap conversion quotes |

### Agent execution architecture

1. **Observe:** Read purchases, deadlines, and marketplace offers.
2. **Reason:** Gemini evaluates available recovery opportunities.
3. **Decide:** Select the most beneficial permitted action.
4. **Validate:** Backend checks permissions, price limits, and contract state.
5. **Execute:** Submit an authorized blockchain transaction.
6. **Verify:** Read transaction receipt and update activity log.

Use a scheduled backend worker to check pending purchases and marketplace offers periodically. Do not rely on the user keeping the website open.

The AI never receives unrestricted customer wallet keys.

## 8. Build a merchant simulator

This is an important component.

We cannot simply tokenize a Netflix, Adobe, or Spotify subscription and assume the new owner will receive access.

Instead, build a small working SaaS application called **Reclaim Studio**, which sells access to a premium AI tool.

### Example product

**Annual Pro Plan — 120 HBAR**

- Premium AI tools
- Protected checkout
- Transferable subscription access

When a customer purchases the plan, the merchant issues a subscription token. When another customer buys that token through the recovery marketplace, the original customer loses premium access and the new customer receives it.

For the MVP, the merchant application can verify token ownership directly before granting access. This makes the token genuinely useful instead of being just an NFT representing a receipt.

## 9. How the complete product works

Consider this end-to-end demonstration:

1. Alice purchases a transferable annual subscription for 120 test HBAR.
2. Four months pass in a simulated timeline. Alice no longer needs the subscription.
3. RECLAIM resolves the broker's ENS records and discovers its service endpoint.
4. The broker receives offers of 50, 58, and 64 HBAR. Alice's minimum is 60 HBAR.
5. Bob deposits 64 HBAR into resale escrow. The entitlement is locked.
6. Bob receives the entitlement. Alice receives 62.72 HBAR and the broker earns 1.28 HBAR.

The numbers are illustrative. This is a simulated walkthrough, not a live blockchain transaction.

## 10. Frontend development

Build seven main screens:

1. **Landing page:** Explain purchase protection and money recovery.
2. **Customer dashboard:** Protected purchases, subscriptions, and recovered money.
3. **Protected checkout:** Wallet connection, purchase conditions, and escrow payment.
4. **Recovery marketplace:** Browse, list, and purchase transferable subscriptions.
5. **AI recovery centre:** Live agent activity, negotiations, and approvals.
6. **Merchant dashboard:** Create products, issue entitlements, and confirm delivery.
7. **Transaction history:** Financial records with links to blockchain explorers.

Design direction: premium fintech, off-white and dark charcoal backgrounds, lime-green accents, clean typography, and minimal crypto terminology.

## 11. Repository structure

```text
reclaim/
├── frontend/
│   ├── app/
│   │   ├── dashboard/
│   │   ├── checkout/
│   │   ├── marketplace/
│   │   ├── agents/
│   │   └── merchant/
│   ├── components/
│   └── lib/
│       ├── hedera.ts
│       ├── ens.ts
│       └── wallet.ts
├── backend/
│   ├── agents/
│   │   ├── guardian.py
│   │   └── broker.py
│   ├── integrations/
│   │   ├── hedera.py
│   │   ├── ens.py
│   │   └── uniswap.py
│   ├── services/
│   ├── routes/
│   └── main.py
├── contracts/
│   ├── PurchaseEscrow.sol
│   ├── PurchaseToken.sol
│   └── RecoveryMarketplace.sol
├── merchant-demo/
├── scripts/
├── tests/
├── .env.example
├── FEEDBACK.md
└── README.md
```

## 12. Development timeline

Assuming a small team and 24 hours:

| Workstream | Time window |
|---|---|
| Setup | 0–2 hours |
| Hedera contracts | 1–8 hours |
| Backend | 2–10 hours |
| Frontend | 2–15 hours |
| AI agents | 6–13 hours |
| ENS | 9–14 hours |
| Uniswap (optional) | 14–18 hours |
| Integration tests | 17–21 hours |
| Demo and submission | 21–24 hours |

### Suggested team distribution

| Role | Responsibilities |
|---|---|
| Developer 1 | Hedera contracts, deployment, transaction tests |
| Developer 2 | FastAPI, Gemini agents, ENS integration |
| Developer 3 | Frontend, wallet integration, marketplace |
| Developer 4 | Merchant simulator, optional Uniswap, testing and pitch |

## 13. Final prize strategy

| Sponsor | What we demonstrate | Priority |
|---|---|---|
| Hedera | Escrow, refunds, tokenization, profitable recovery agent | P0 |
| ENS | Autonomous agent identity, discovery, and payment information | P0 |
| Uniswap | Currency-flexible checkout on a supported network | P2 |
| ETHGlobal finalist | Complete consumer product with meaningful agentic commerce | P0 |

## What will make the judges remember us?

Imagine performing this demonstration live:

A customer purchases a subscription. They no longer need it. Their AI agent discovers buyers, negotiates a price, transfers the subscription rights, and recovers their money. The buyer immediately gains access to the premium service.

Then we demonstrate an undelivered purchase being refunded through a smart contract.

Every financial action has a verifiable transaction record.

**We aren't building another crypto payment gateway. We're building a payment protocol that gives spending an exit strategy.**

Start with Hedera escrow and the merchant simulator. Once those work, build subscription resale, add autonomous negotiation, integrate ENS, and finally consider Uniswap.

The code snippets above are implementation scaffolding, not a tested repository. This plan uses a testnet-only MVP with a simulated merchant to avoid external licensing dependencies. Real merchant integrations, production security audits, fiat payment compliance, cross-chain settlement, and final prize eligibility remain unresolved.
