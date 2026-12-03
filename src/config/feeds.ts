/*
 * Every Chainlink data feed on Robinhood Chain mainnet (chain 4663), from Chainlink's public feed directory
 * (https://reference-data-directory.vercel.app/feeds-robinhood-mainnet.json, fetched 3 Dec 2026) and checked on chain the
 * same day: all 63 proxies answered description(), decimals() and latestRoundData() through Multicall3.
 * `heartbeat` and `deviation` are what the directory documents; the site measures the real update rhythm from round history.
 * `label` drops the "Robinhood" prefix of the directory name (the on-chain description is shown next to it).
 */
export type FeedKind = "crypto" | "stock" | "rate";
export type FeedInfo = { label: string; description: string; address: `0x${string}`; decimals: number; heartbeat: number; deviation: number; kind: FeedKind };

export const FEEDS: readonly FeedInfo[] = [
  { label: "ETH / USD", description: "ETH / USD", address: "0x78F3556b67E17Df817D51Ef5a990cDaF09E8d3A9", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "BTC / USD", description: "BTC / USD", address: "0xa2c5184bF03d373Dc9dE4876eb4Bce595B460251", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "BTC.B / USD", description: "BTC.B / USD", address: "0x5BB5e6a17a477d5B6Fec77b4322daD4A66bFb732", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "CBBTC / USD", description: "CBBTC / USD", address: "0x0009cD492adf8167f9eEBf1293556A673530a21a", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "ENA / USD", description: "ENA / USD", address: "0x2A291496b3aa19d8948e442Ef28Ee952f3Ee97E8", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "EURC / USD", description: "EURC / USD", address: "0xfF2B10c1973eD10c841434f98e456d8f3a0D7DD8", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "GLD / USD", description: "GLD / USD", address: "0x470A51258068043bd43dC0a56245625C9fE86eB0", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "LBTC / USD", description: "LBTC / USD", address: "0xa621344AdAEE699491597Fd8890E0C59a5BFBE59", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "LINK / USD", description: "LINK / USD", address: "0xe86e3422Aa9B5e8ee9f3E41a63975bC387A8bce9", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "SYRUPUSDC / USD", description: "SYRUPUSDC / USD", address: "0x8765c3B9Cda41d1029E780D0c1C37C8200DC4675", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "USDC / USD", description: "USDC / USD", address: "0x9e6f4605992a899eE2999999F3Ec80C41F452546", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "USDE / USD", description: "USDE / USD", address: "0xb9fB4e65744E4178894f7C61CF80E8a48A5f224a", decimals: 8, heartbeat: 3600, deviation: 0.1, kind: "crypto" },
  { label: "USDG / USD", description: "USDG / USD", address: "0x61B7e5650328764B076A108EFF5fa7282a1B9aD2", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "USDS / USD", description: "USDS / USD", address: "0x2D88D75b625633dCcd65d9d53BfDD3Aea2d8e84f", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "USDT / USD", description: "USDT / USD", address: "0xbf3550B6fAe1671da7C238Af12e03Ac586BEf3B1", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "WBTC / USD", description: "WBTC / USD", address: "0x62107b0d3adA75fc1697fD342d99eed947a3aA5E", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "WEETH / USD", description: "WEETH / USD", address: "0xf882e1D50352aecB0Ac85378378918BCf40511e7", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "WSTETH / USD", description: "WSTETH / USD", address: "0x3F5040B50FB37934573B210fE54B53a6F1A792E8", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "crypto" },
  { label: "AAPL / USD", description: "Robinhood AAPL / USD", address: "0x6B22A786bAa607d76728168703a39Ea9C99f2cD0", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "AMD / USD", description: "RHAMD / USD", address: "0x943A29E7ae51A4798823ca9eEd2ed533B2A22C72", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "AMZN / USD", description: "Robinhood AMZN / USD", address: "0xD5a1508ceD74c084eBf3cBe853e2C968fB2a651C", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "ANT / USD", description: "ANT / USD", address: "0x2CE18e8D24018b6d25FD8d920FB4A9915f3a233f", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "ASML / USD", description: "Robinhood ASML / USD", address: "0xB4106147E8cce40b7d46124090d373A71b70f87D", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "BABA / USD", description: "Robinhood BABA / USD", address: "0x62Cc8F9b5f56a33c9C8A60c8B92779f523c4E984", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "CLSK / USD", description: "Robinhood CLSK / USD", address: "0x810c12D3a554Bc47fd39597Fe3b3AAC4941F50eF", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "COIN / USD", description: "Robinhood COIN / USD", address: "0xA3a468A452940B7D6b69991207B508c609a98Ef2", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "CRCL / USD", description: "Robinhood CRCL / USD", address: "0x6652eDf64bA3731C4F2D3ce821A0Fb1f1f6b482a", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "CRWV / USD", description: "Robinhood CRWV / USD", address: "0xe1b3aABCAFAd1c94708dc1367dcfF8Aa4407487C", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "DELL / USD", description: "Robinhood DELL-USD", address: "0x1C6c8cADBe02E19129c39dDB92281cE4c0bf206b", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "EWY / USD", description: "Robinhood EWY / USD", address: "0xEFdf54610B62A7753Ec30bDc380847c12D32e1D1", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "GME / USD", description: "Robinhood GME / USD", address: "0x27C71df6A64fB476468EdF256CF72c038baB5B67", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "GOOGL (24/7)", description: "Robinhood GOOGL (24/7)", address: "0x53e040D2C8c9278cBc4b702328aC652068a0E063", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "GOOGL / USD", description: "Robinhood GOOGL / USD", address: "0xF6f373a037c30F0e5010d854385cA89185AE638b", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "INTC / USD", description: "RHINTC / USD", address: "0x3f390C5C24628Ac7C489515402235FeAD71D1913", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "IONQ / USD", description: "Robinhood IONQ / USD", address: "0x22EfeC4919baf55F360E0EDee4AbEB26DE4971eb", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "META / USD", description: "Robinhood META / USD", address: "0x7C38C00C30BEe9378381E7B6135d7283356D71b1", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "MSFT / USD", description: "RHMSFT / USD", address: "0x45C3C877C15E6BA2EBB19eA114Ea508d14C1Af2E", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "MSTR / USD", description: "Robinhood MSTR / USD", address: "0x396118bdFB181e6240E74D243F266B061c0edc3D", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "MU / USD", description: "RHMU / USD", address: "0x425EEFdCf05ed6526C3cE61Af99429A228a6d596", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "NBIS / USD", description: "Robinhood NBIS / USD", address: "0xE1D87B116Ba0fe898998f1D140339D1fA1E09705", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "NVDA (24/7)", description: "Robinhood NVDA (24/7)", address: "0x321A36e441DfBadA01Aa6f9884F14a344E133D1F", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "NVDA / USD", description: "RHNVDA / USD", address: "0x379EC4f7C378F34a1B47E4F3cbeBCbAC3E8E9F15", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "ORCL / USD", description: "Robinhood ORCL / USD", address: "0x0e6a64a2B58A6693a531E6c555f3A5d042eEA844", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "PLTR / USD", description: "Robinhood PLTR / USD", address: "0x820ABedFF239034956B7A9d2F0a331f9F075eB4c", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "QQQ / USD", description: "Robinhood QQQ / USD", address: "0x80901d846d5D7B030F26B480776EE3b29374C2ae", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "RGTI / USD", description: "Robinhood RGTI / USD", address: "0x2A045cF1C49c61c166C036d2f06FA2D2d984f765", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "RKLB / USD", description: "Robinhood RKLB / USD", address: "0x045477BF65Aef6f4F2386ad0164579e48381CC74", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "SGOV / USD", description: "Robinhood SGOV-USD", address: "0xa0DF4ee0fFf975306345875E3548Fcc519577A11", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "SLV / USD", description: "Robinhood SLV / USD", address: "0x209b73908e92Ae021826eD79609845451Ecba2ce", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "SNDK (24/7)", description: "Robinhood SNDK (24/7)", address: "0x7FA2c251b345b8492C039a59a42b38603a05Ed9b", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "SNDK / USD", description: "RHSNDK / USD", address: "0xfb133Fa4B7b385802B693a293606682Df47109A3", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "SPCX / USD", description: "Robinhood SPCX / USD", address: "0xB265810950ba6c5C0Ff821c9963014a56fD8Bffb", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "SPY / USD", description: "RHSPY / USD", address: "0x319724394D3A0e3669269846abE664Cd621f9f6A", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "TSLA (24/7)", description: "Robinhood TSLA (24/7)", address: "0x39eDf5ef54150A30d2C4F1b982FbB8f93050BC37", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "TSLA / USD", description: "RHTSLA / USD", address: "0x4A1166a659A55625345e9515b32adECea5547C38", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "TSM / USD", description: "Robinhood TSM / USD", address: "0x874cF94aa8eC88Fd9560094dD065f2fB3E41Fc2F", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "USAR / USD", description: "Robinhood USAR-USD", address: "0xA994d3684e8400A6c8078226925779FdeE682DD9", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "USO / USD", description: "RHUSO / USD", address: "0x75a9c76Ef439e2C7c2E5a34Ab105EcFe3766431c", decimals: 8, heartbeat: 86400, deviation: 0.5, kind: "stock" },
  { label: "SYRUPUSDC / USDC Exchange Rate", description: "SYRUPUSDC / USDC Exchange Rate", address: "0x6317f016FA3e312C4625dee51d32b43a223011f8", decimals: 18, heartbeat: 86400, deviation: 0.05, kind: "rate" },
  { label: "SYRUPUSDT / USDT Exchange Rate", description: "SYRUPUSDT / USDT Exchange Rate", address: "0xBB688c0184Ce03fEdac89D71ccE752Ab21bC2999", decimals: 18, heartbeat: 86400, deviation: 0.05, kind: "rate" },
  { label: "WEETH / EETH Exchange Rate", description: "WEETH / EETH Exchange Rate", address: "0xb63f44E40aA811Cc69Fc55da786a5F3834100B4A", decimals: 18, heartbeat: 86400, deviation: 0.05, kind: "rate" },
  { label: "WSTETH / STETH Exchange Rate", description: "WSTETH / STETH Exchange Rate", address: "0x8E3Eb706B170c8FD1DdcD402932D952887736f9A", decimals: 18, heartbeat: 86400, deviation: 0.05, kind: "rate" },
  { label: "syrupUSDG / USDG Exchange Rate", description: "syrupUSDG / USDG Exchange Rate", address: "0xDd194C66aDcb422F188a04434e4824D70c151cF0", decimals: 18, heartbeat: 86400, deviation: 0.05, kind: "rate" },
];

export const FEED_DIRECTORY_URL = "https://reference-data-directory.vercel.app/feeds-robinhood-mainnet.json";
export const FEEDS_CHECKED = "2026-12-03";

/** Chainlink ETH/USD on Robinhood Chain. */
export const ETH_USD_FEED = "0x78F3556b67E17Df817D51Ef5a990cDaF09E8d3A9";

const BY_ADDRESS = new Map(FEEDS.map((f) => [f.address.toLowerCase(), f]));
export const feedByAddress = (a: string) => BY_ADDRESS.get(a.toLowerCase()) ?? null;
export const isKnownFeed = (a: string) => BY_ADDRESS.has(a.toLowerCase());

export const FEED_ABI = [
  {
    type: "function",
    name: "latestRoundData",
    stateMutability: "view",
    inputs: [],
    outputs: [
      { name: "roundId", type: "uint80" },
      { name: "answer", type: "int256" },
      { name: "startedAt", type: "uint256" },
      { name: "updatedAt", type: "uint256" },
      { name: "answeredInRound", type: "uint80" },
    ],
  },
  {
    type: "function",
    name: "getRoundData",
    stateMutability: "view",
    inputs: [{ name: "roundId", type: "uint80" }],
    outputs: [
      { name: "roundId", type: "uint80" },
      { name: "answer", type: "int256" },
      { name: "startedAt", type: "uint256" },
      { name: "updatedAt", type: "uint256" },
      { name: "answeredInRound", type: "uint80" },
    ],
  },
  { type: "function", name: "decimals", stateMutability: "view", inputs: [], outputs: [{ type: "uint8" }] },
  { type: "function", name: "description", stateMutability: "view", inputs: [], outputs: [{ type: "string" }] },
] as const;
