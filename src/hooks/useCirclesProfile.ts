import * as React from 'react';
import { Sdk } from '@aboutcircles/sdk';
import type { Address } from 'viem';

const sdk = new Sdk();

export function useCirclesProfile(address: Address | undefined): {
  displayName: string | undefined;
  isLoading: boolean;
} {
  const [displayName, setDisplayName] = React.useState<string | undefined>();
  const [isLoading, setIsLoading] = React.useState(false);

  React.useEffect(() => {
    if (!address) {
      setDisplayName(undefined);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    sdk
      .getAvatar(address)
      .then(async (avatar) => {
        if (cancelled) return;
        const profile = await avatar.profile.get();
        setDisplayName(profile?.name);
      })
      .catch(() => {
        if (!cancelled) setDisplayName(undefined);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [address]);

  return { displayName, isLoading };
}
