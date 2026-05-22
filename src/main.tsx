/// <reference types="vite/client" />
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider } from 'wagmi';
import { Buffer } from 'buffer';
import { ToastContainer } from 'react-toastify';
import App from './App';
import { AppProviders } from './AppProviders';
import { configureSeerSdk } from './config/seer';
import { wagmiConfig } from './config/wagmi';
import './index.css';
import 'react-toastify/dist/ReactToastify.css';

configureSeerSdk();

const queryClient = new QueryClient();

(globalThis as { Buffer?: typeof Buffer }).Buffer =
  (globalThis as { Buffer?: typeof Buffer }).Buffer || Buffer;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <AppProviders>
          <App />
          <ToastContainer />
        </AppProviders>
      </QueryClientProvider>
    </WagmiProvider>
  </StrictMode>
);
