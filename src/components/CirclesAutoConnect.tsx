import { useCirclesAutoConnect } from '../hooks/useCirclesWallet';

/** Connects wagmi to the Circles host wallet when running embedded. */
export function CirclesAutoConnect(): null {
  useCirclesAutoConnect();
  return null;
}

export default CirclesAutoConnect;
