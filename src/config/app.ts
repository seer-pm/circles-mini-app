/** Circles-only collateral profile for Seer SDK */
export const CIRCLES_COLLATERAL_PROFILE = 'circles' as const;

export const APP_CONFIG = {
  name: 'Circles Markets',
  shortName: 'Circles',
  titleHighlight: 'Markets',
  description:
    'Prediction markets on Gnosis — trade outcomes with Circles CRC (s-gCRC).',
  tagline:
    'Trade on real-world outcomes with on-chain markets collateralized in Circles CRC.',
  connectWalletLabel: 'Connect Wallet',
  openInCirclesLabel: 'Open in Circles',
  builtOnLabel: 'Built on Seer × Circles',
  seerUrl: 'https://seer.pm',
  circlesUrl: 'https://aboutcircles.com',
} as const;
