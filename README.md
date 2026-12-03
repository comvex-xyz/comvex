# Comvex

Comvex is a price cutoff kit for Solidity builders on Robinhood Chain. A contract that reads a Chainlink price usually refuses it once the round is "too old", and the mistakes sit exactly at that edge: 60 seconds accepted or refused, `<` instead of `<=`, no check at all. Comvex turns the edge into one object, a cutoff policy (one feed, one maximum age), writes a guard and a Foundry test for it, runs the 59, 60 and 61 second cases against live chain state, and records the result on chain.

When does your contract stop trusting a price? COMVEX helps builders test that cutoff.

## Read this before anything else

This repository is the working code behind https://comvex.xyz.

- **What runs today.** Policy authoring with a generated Solidity guard and Foundry test (written in the browser), the boundary run against the reference gate, any deployed contract or undeployed bytecode, live feed ages and measured update rhythm for all 63 Chainlink feeds on Robinhood Chain, and the report pages.
- **What reads live data.** Every number comes from Robinhood Chain through JSON-RPC: `latestRoundData()` and `getRoundData()` of the feeds through Multicall3, and `eth_call` with a block-time override (the fourth parameter) and a state override for the boundary cases. Nothing is filled in when a read fails.
- **The contracts.** `ComvexCutoffRegistry` records policies and reports and checks on chain what it can (expected verdicts, the round, the code hash, the live case). `ComvexPriceGate` is the reference guard. Both are deployed on Robinhood Chain (`0x7305f094e68adf1e82b4d7b7379e40eeec50b415` and `0x9b738ed6b8a75ea3f31f37837b821a80878c460f`, 3 December 2026) and their source has a full match on Sourcify (creation and runtime code). Every write is still shown first as a dry run with its exact call data before a wallet signs it.
- **Planned, not built.** Paying for hosted runs across many feeds and contract versions with $COMVEX is a Concept.
- **What nothing here claims.** A passing boundary covers the age rule at the tested offsets for one round. It does not make a contract correct, does not judge the price itself, and gives $COMVEX no value.

## Layout

| Path | What it is |
|---|---|
| `src/app/` | Pages (`/`, `/policy`, `/boundary`, `/feeds`, `/reports`, `/docs`, `/token`) and API routes. |
| `src/components/` | Interface components: the kit (policy builder, boundary lab, feeds table, reports), site shell, wallet dialog. |
| `src/config/` | `brand.ts` (name, ticker, token address, links), `contracts.ts` (deployed addresses), `feeds.ts` (the 63 feeds). |
| `src/lib/cutoff/` | The guard generator, the boundary run, the rhythm maths, the feed allowlist, registry types and reasons. |
| `src/lib/` | Chain reads, the hardened RPC relay, rate limits, transaction fees. |
| `contracts/` | Solidity sources (`src/`, including one generated policy in `src/generated/`) and Foundry tests (`test/`). |
| `scripts/` | `verify-deployment`, the contract artifact builder and the generator fixture writer. |
| `examples/` | `boundary-cli.mts`: the boundary run from a terminal or a CI job (`npm run boundary`), exit code 0 when every case matches the rule. |
| `public/` | Brand images and wallet logos. |

## Run the tests

Node.js 20 or newer.

```
npm install
npm run typecheck
npm test
```

Contracts use [Foundry](https://book.getfoundry.sh/):

```
cd contracts
bash setup.sh
forge test
forge test --match-contract Fork --fork-url https://rpc.mainnet.chain.robinhood.com --evm-version cancun
```

Run a boundary from the terminal (no browser, no wallet, no token):

```
npm run boundary -- --feed 0x78F3556b67E17Df817D51Ef5a990cDaF09E8d3A9 --max-age 60
npm run boundary -- --feed <feed> --max-age 60 --target <your contract> --call <call data> --mode 0
```

### What was checked for this snapshot

Checked on 3 December 2026, after both contracts were deployed on Robinhood Chain mainnet:

- `npm run typecheck` and `npx eslint src examples`: clean.
- `npm test`: 50 of 50 passed.
- `forge test` (earlier the same day, before the mainnet deployment; no contract source changed since): 34 of 34 passed (unit, hostile targets, fuzz, three invariants, the generated policy test). On a Robinhood Chain fork: 5 of 5 fork tests (ETH / USD, BTC / USD and NVDA / USD boundaries, round history, deploy gas) and 4 of 4 tests of the generated policy against the real ETH / USD round.
- Browser run on a local fork of Robinhood Chain (chain id 4663) with both contracts deployed on it: 10 of 10 steps passed (wallet dialog and menu, header widths 360 to 1440, the home boundary run, policy files and dry run, registering a policy, a gate report, an off-by-one guard recorded as differing, a candidate-code report, the report pages with a re-run, all 63 feeds). `verify-deployment` printed MATCH for the deployed pair and MISMATCH when the addresses were swapped. `/deploy` answers 404 on every host.
- Deploy gas on that fork: `ComvexCutoffRegistry` 2,084,141, `ComvexPriceGate` 248,302.
- `npm run boundary` against Robinhood Chain mainnet (before the deployment, gate placed with an override) (ETH / USD, 60 s): +59 s and +60 s accepted, +61 s and the live case refused, 4 of 4 as the rule expects.
- Mainnet deployment: `ComvexCutoffRegistry` at `0x7305f094e68adf1e82b4d7b7379e40eeec50b415` (block 128,974,433) and `ComvexPriceGate` at `0x9b738ed6b8a75ea3f31f37837b821a80878c460f` (block 128,974,529). Both receipts have status 1 and the expected contract address; `verify-deployment` printed MATCH against the official RPC; Sourcify reports a full match for both.
- A boundary run on the deployed gate through `POST /api/boundary` (ETH / USD, 60 s, not placed with an override): +59 s and +60 s accepted, +61 s refused with `StalePrice(61, 60)`, the live case accepted, 4 of 4 as the rule expects.

Not run for this snapshot: no transaction was sent to the mainnet contracts (0 policies, 0 reports at the time of writing); WalletConnect (no project id configured).

## Look at the site

```
npm install
npm run build
npm start
```

Open http://localhost:4950. Feeds, policies and boundary runs work with no configuration (the official Robinhood Chain RPC is the default). Without `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` the wallet dialog shows WalletConnect as "Not configured on this site yet"; browser wallets still connect.

## Contracts

| Contract | Address | Explorer |
|---|---|---|
| ComvexCutoffRegistry | `0x7305f094e68adf1e82b4d7b7379e40eeec50b415` | [Blockscout](https://robinhoodchain.blockscout.com/address/0x7305f094e68adf1e82b4d7b7379e40eeec50b415) |
| ComvexPriceGate | `0x9b738ed6b8a75ea3f31f37837b821a80878c460f` | [Blockscout](https://robinhoodchain.blockscout.com/address/0x9b738ed6b8a75ea3f31f37837b821a80878c460f) |

`ComvexCutoffRegistry` keeps cutoff policies (feed, maximum age, author) and boundary reports. When a report is submitted it computes the expected verdict of every case from the policy, checks that the feed knows the round and stores the round's real `updatedAt`, checks the target's code hash, and runs the live case itself in the same transaction. Which offset cases were accepted is the reporter's statement (a contract cannot move its own clock), tied to a report hash that anyone can recompute from the published requests. `ComvexPriceGate` is a stateless reference guard (`readFresh`, `isFresh`). Both have no owner, no admin, no fee, no pause and no upgrade, and hold no funds.

## Verify a deployment

```
npm run verify-deployment -- --registry <address> --registry-tx <creation tx> --gate <address> --gate-tx <creation tx>
```

For the live pair:

```
npm run verify-deployment -- --registry 0x7305f094e68adf1e82b4d7b7379e40eeec50b415 --registry-tx 0xd0b7e5c769e57dc1386c5b496b1f27afccf8907ba704ac291206b934e5af0f90 --gate 0x9b738ed6b8a75ea3f31f37837b821a80878c460f --gate-tx 0xeebb99e14bac6a243bd8f3daca83173db06646f88e01e2e42f31b8ce507c8d91
```

The script compares the bytecode on Robinhood Chain with the build in this repository and prints MATCH or the first difference. `VERIFY_RPC_URL` points it at another endpoint.

## Add the network to your wallet

| Field | Value |
|---|---|
| Network | Robinhood Chain |
| Chain ID | 4663 |
| Currency | ETH |
| RPC | https://rpc.mainnet.chain.robinhood.com |
| Explorer | https://robinhoodchain.blockscout.com |

The site offers to add it when you connect.

## Data sources and limits

- **Feed list:** Chainlink's directory for Robinhood Chain mainnet, checked on chain when the list was built (`src/config/feeds.ts`). Feeds are never discovered from logs.
- **Feed ages and rhythm:** read at one block through Multicall3, cached 20 seconds (48 rounds for one feed, cached 30 seconds). A feed that does not answer is shown as not read.
- **Boundary runs:** one batch of `eth_call` at a pinned block. If the node ignores the block-time override (checked with a clock probe in the same batch), nothing is judged.
- **Registry:** read through its own views, cached 15 seconds; at most 200 policies and the newest 50 reports are listed.
- **Rate limits:** every API route is limited per network; the boundary run allows a few runs per minute.

## Token

$COMVEX is the Comvex token on Robinhood Chain. Contract address: announced on https://comvex.xyz at launch. It has no promised value. Paying for hosted boundary runs with it is planned (Concept) and not built; nothing in the kit needs it.

## Deploy your own

1. Import the repository into a Next.js host (framework preset Next.js, root `./`).
2. Optional environment variables (names and formats only):

| Variable | What it is for | Format |
|---|---|---|
| `ROBINHOOD_RPC_URL` | Server-side RPC for feeds, boundary runs and the relay; must support `eth_call` block and state overrides | `https://…` |
| `NEXT_PUBLIC_ROBINHOOD_RPC_URL` | Browser RPC override (public) | `https://…` |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | WalletConnect in the wallet dialog | 32 hex characters |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Shared rate-limit store (otherwise per instance, in memory) | `https://…`, token string |
| `STORE_KEY_PREFIX` | Key prefix in that store | short string, default `comvex:` |

3. Contracts: deploy `ComvexCutoffRegistry` and `ComvexPriceGate` (no constructor arguments, any order), put both addresses, both deployment blocks and both creation transactions into `src/config/contracts.ts`, then run `npm run verify-deployment`.
4. After the deploy: `/` answers 200, `/api/health` returns `ok: true`, `/api/proof` shows chain id 4663, and a run on `/boundary` returns four cases.

## Contributing

Fork the repository, branch from `main`, and run `npm run typecheck`, `npm test` and `npm run build`, and `bash setup.sh && forge test` in `contracts/` before opening a pull request. For a bug, open an issue with the expected and actual behavior and minimal steps. Keep private keys, seed phrases and environment values out of issues.

## Security

Please do not open a public issue for a suspected vulnerability. Use GitHub private vulnerability reporting: open the **Security** tab of this repository and choose **Report a vulnerability**. If that is not available, write to security@comvex.xyz. The contracts, the API routes, the RPC relay and transaction building are in scope; wallets, RPC providers, explorers, Chainlink feeds and launchpads are not. There is no bug bounty.

## Notices and license

This project's original code is released under the [MIT License](LICENSE). Self-hosted fonts: Newsreader, Inter and Geist Mono, each under the SIL Open Font License (`src/fonts/OFL-*.txt`). Wallet logos in `public/wallets/` belong to their projects and are used only to identify the wallet. Chainlink and Robinhood are names of their owners; Comvex is not affiliated with either. The Comvex name, logo and artwork belong to the project and are not licensed for reuse as a brand.
