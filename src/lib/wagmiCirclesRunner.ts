import type { ContractRunner, TransactionRequest } from '@aboutcircles/sdk-types';
import {
  getAccount,
  sendTransaction,
  waitForTransactionReceipt,
} from '@wagmi/core';
import {
  createPublicClient,
  http,
  type Address,
  type PublicClient,
  type TransactionReceipt,
} from 'viem';
import { gnosis } from 'viem/chains';
import { gnosisPrimaryRpcUrl } from '../config/rpc';
import { wagmiConfig } from '../config/wagmi';

const TX_CONFIRMATIONS = Number(import.meta.env.VITE_TX_CONFIRMATIONS ?? 0);

export const circlesPublicClient: PublicClient = createPublicClient({
  chain: gnosis,
  transport: http(gnosisPrimaryRpcUrl),
});

export class WagmiContractRunner implements ContractRunner {
  address?: Address;
  readonly publicClient = circlesPublicClient;

  async init(): Promise<void> {
    const { address } = getAccount(wagmiConfig);
    this.address = address;
  }

  async sendTransaction(
    txs: TransactionRequest[]
  ): Promise<TransactionReceipt> {
    if (!this.address) {
      await this.init();
    }
    if (!this.address) {
      throw new Error('Wallet not connected');
    }

    let lastReceipt: TransactionReceipt | undefined;

    for (const tx of txs) {
      const hash = await sendTransaction(wagmiConfig, {
        account: this.address,
        to: tx.to,
        data: tx.data,
        value: tx.value ?? 0n,
      });

      lastReceipt = await waitForTransactionReceipt(wagmiConfig, {
        hash,
        confirmations: TX_CONFIRMATIONS,
      });
    }

    if (!lastReceipt) {
      throw new Error('No transaction sent');
    }

    return lastReceipt;
  }
}

export function createWagmiCirclesRunner(): WagmiContractRunner {
  return new WagmiContractRunner();
}
