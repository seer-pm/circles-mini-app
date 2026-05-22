import {
  isMiniappMode,
  onWalletChange,
  sendTransactions,
  type Transaction,
} from '@aboutcircles/miniapp-sdk';
import { ChainNotConfiguredError, createConnector } from '@wagmi/core';
import {
  getAddress,
  keccak256,
  numberToHex,
  stringToHex,
  SwitchChainError,
  type Hash,
  type Hex,
} from 'viem';
import { gnosis } from 'wagmi/chains';
import { gnosisPrimaryRpcUrl } from '../config/rpc';

export { isMiniappMode };

const GNOSIS_CHAIN_ID = gnosis.id;
const GNOSIS_CHAIN_ID_HEX = numberToHex(GNOSIS_CHAIN_ID);

type RpcTx = {
  to: string;
  data?: string;
  value?: string | Hex | bigint;
  from?: string;
};

function toCirclesTransaction(tx: RpcTx): Transaction {
  const value =
    tx.value === undefined || tx.value === null
      ? undefined
      : typeof tx.value === 'bigint'
        ? `0x${tx.value.toString(16)}`
        : String(tx.value);

  return {
    to: tx.to,
    data: tx.data,
    value,
  };
}

type Listener = (...args: unknown[]) => void;

function createCirclesEthProvider(rpcUrl: string) {
  let address: string | null = null;
  const listeners: Record<string, Set<Listener>> = {};
  const callsStatusCache = new Map<string, Hash[]>();

  onWalletChange((addr) => {
    const prev = address;
    address = addr;
    if (prev !== addr) {
      emit('accountsChanged', addr ? [getAddress(addr)] : []);
    }
  });

  function on(event: string, fn: Listener) {
    (listeners[event] ??= new Set()).add(fn);
    return () => {
      listeners[event]?.delete(fn);
    };
  }

  function emit(event: string, ...args: unknown[]) {
    listeners[event]?.forEach((fn) => {
      fn(...args);
    });
  }

  async function fetchReceipt(hash: Hash) {
    const response = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'eth_getTransactionReceipt',
        params: [hash],
      }),
    });
    const json = (await response.json()) as {
      result?: {
        transactionHash: Hash;
        blockNumber: Hex;
        status: Hex;
        gasUsed: Hex;
        logs: unknown[];
      } | null;
    };
    return json.result;
  }

  async function request({
    method,
    params,
  }: {
    method: string;
    params?: unknown;
  }): Promise<unknown> {
    switch (method) {
      case 'eth_accounts':
      case 'eth_requestAccounts':
        return address ? [getAddress(address)] : [];

      case 'eth_chainId':
        return GNOSIS_CHAIN_ID_HEX;

      case 'eth_sendTransaction': {
        const [tx] = (params ?? []) as [RpcTx];
        const hashes = await sendTransactions([toCirclesTransaction(tx)]);
        return hashes[0];
      }

      case 'wallet_sendCalls': {
        const [{ calls }] = (params ?? []) as [
          { calls: RpcTx[]; from?: string; chainId?: string },
        ];
        const hashes = await sendTransactions(
          calls.map((call) => toCirclesTransaction(call))
        );
        const id = keccak256(
          stringToHex(JSON.stringify({ calls, chainId: GNOSIS_CHAIN_ID }))
        );
        callsStatusCache.set(id, hashes as Hash[]);
        return { id };
      }

      case 'wallet_getCallsStatus': {
        const [id] = (params ?? []) as [string];
        const hashes = callsStatusCache.get(id);
        if (!hashes?.length) {
          return {
            atomic: true,
            chainId: GNOSIS_CHAIN_ID_HEX,
            id,
            status: 100,
            receipts: [],
            version: '2.0.0',
          };
        }

        const receipts = await Promise.all(hashes.map(fetchReceipt));
        const allReady = receipts.every((r) => r?.blockNumber);

        if (!allReady) {
          return {
            atomic: true,
            chainId: GNOSIS_CHAIN_ID_HEX,
            id,
            status: 100,
            receipts: [],
            version: '2.0.0',
          };
        }

        return {
          atomic: true,
          chainId: GNOSIS_CHAIN_ID_HEX,
          id,
          status: 200,
          receipts: receipts.map((r) => ({
            transactionHash: r!.transactionHash,
            blockNumber: r!.blockNumber,
            status: r!.status,
            gasUsed: r!.gasUsed,
            logs: r!.logs,
          })),
          version: '2.0.0',
        };
      }

      case 'wallet_getCapabilities':
        return {
          [GNOSIS_CHAIN_ID_HEX]: {
            atomicBatch: { supported: true },
          },
        };

      case 'wallet_switchEthereumChain':
        return null;

      default:
        throw new Error(`Circles miniapp provider: unsupported method ${method}`);
    }
  }

  return { on, request };
}

circlesMiniApp.type = 'circlesMiniApp' as const;

let accountsChanged: Listener | undefined;
let chainChanged: Listener | undefined;
let disconnectListener: Listener | undefined;

export function circlesMiniApp() {
  const provider = createCirclesEthProvider(gnosisPrimaryRpcUrl);

  return createConnector((config) => ({
    id: 'circlesMiniApp',
    name: 'Circles',
    type: circlesMiniApp.type,
    // @ts-expect-error wagmi connect() uses conditional withCapabilities return type
    async connect({ chainId, withCapabilities } = {}) {
      const accounts = (await provider.request({
        method: 'eth_requestAccounts',
      })) as string[];

      if (!accounts.length) {
        throw new Error(
          'No Circles wallet connected. Open this app from the Circles mini-app host.'
        );
      }

      if (!accountsChanged) {
        accountsChanged = (...args: unknown[]) => {
          const accs = (args[0] ?? []) as string[];
          if (accs.length === 0) {
            config.emitter.emit('disconnect');
            return;
          }
          config.emitter.emit('change', {
            accounts: accs.map((x) => getAddress(x)),
          });
        };
        provider.on('accountsChanged', accountsChanged);
      }

      if (!chainChanged) {
        chainChanged = () => {
          config.emitter.emit('change', { chainId: GNOSIS_CHAIN_ID });
        };
        provider.on('chainChanged', chainChanged);
      }

      if (!disconnectListener) {
        disconnectListener = () => {
          config.emitter.emit('disconnect');
        };
        provider.on('disconnect', disconnectListener);
      }

      const targetChainId = chainId ?? GNOSIS_CHAIN_ID;
      if (targetChainId !== GNOSIS_CHAIN_ID) {
        throw new SwitchChainError(new ChainNotConfiguredError());
      }

      if (withCapabilities) {
        return {
          accounts: accounts.map((x) => ({
            address: getAddress(x),
            capabilities: {},
          })),
          chainId: GNOSIS_CHAIN_ID,
        };
      }

      return {
        accounts: accounts.map((x) => getAddress(x)),
        chainId: GNOSIS_CHAIN_ID,
      };
    },
    async disconnect() {
      accountsChanged = undefined;
      chainChanged = undefined;
      disconnectListener = undefined;
    },
    async getAccounts() {
      const accounts = (await provider.request({
        method: 'eth_accounts',
      })) as string[];
      return accounts.map((x) => getAddress(x));
    },
    async getChainId() {
      return GNOSIS_CHAIN_ID;
    },
    async isAuthorized() {
      try {
        const accounts = await this.getAccounts();
        return accounts.length > 0;
      } catch {
        return false;
      }
    },
    async switchChain({ chainId }) {
      const chain = config.chains.find((x) => x.id === chainId);
      if (!chain) {
        throw new SwitchChainError(new ChainNotConfiguredError());
      }
      if (chainId !== GNOSIS_CHAIN_ID) {
        throw new SwitchChainError(new ChainNotConfiguredError());
      }
      config.emitter.emit('change', { chainId });
      return chain;
    },
    onAccountsChanged(accounts) {
      if (accounts.length === 0) {
        config.emitter.emit('disconnect');
      } else {
        config.emitter.emit('change', {
          accounts: accounts.map((x) => getAddress(x)),
        });
      }
    },
    onChainChanged() {
      config.emitter.emit('change', { chainId: GNOSIS_CHAIN_ID });
    },
    onDisconnect() {
      config.emitter.emit('disconnect');
    },
    async getProvider() {
      return provider;
    },
  }));
}
