import { create } from 'zustand';

// 'idle' = no socket created yet (e.g. logged out)
// 'connecting' = socket exists, trying to reach server
// 'connected' = handshake complete
// 'disconnected' = socket exists but offline (reconnect attempts will fire)
// 'failed' = backend unreachable (likely not running)
export const useConnectionStore = create((set) => ({
  status: 'idle',
  lastError: null,

  setStatus: (status, lastError = null) => set({ status, lastError }),
  reset:     () => set({ status: 'idle', lastError: null }),
}));
