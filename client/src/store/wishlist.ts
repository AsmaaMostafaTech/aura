import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { wishlistApi } from '@/services';
import { useAuthStore } from './auth';

interface WishlistState {
  ids: string[];
  loaded: boolean;
  /** Merge local guest wishlist with the server copy once the user is signed in. */
  hydrate: () => Promise<void>;
  toggle: (productId: string) => Promise<boolean>;
  has: (productId: string) => boolean;
  clear: () => void;
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      ids: [],
      loaded: false,
      hydrate: async () => {
        if (useAuthStore.getState().status !== 'authed') return;
        const local = get().ids;
        const server = await wishlistApi.list();
        const serverIds = new Set(server.map((p) => p.id));
        const missing = local.filter((id) => !serverIds.has(id));
        await Promise.all(missing.map((id) => wishlistApi.toggle(id).catch(() => null)));
        set({ ids: [...serverIds, ...missing], loaded: true });
      },
      toggle: async (productId) => {
        const { ids } = get();
        const next = ids.includes(productId) ? ids.filter((id) => id !== productId) : [...ids, productId];
        set({ ids: next });
        if (useAuthStore.getState().status === 'authed') {
          try {
            const { wishlisted } = await wishlistApi.toggle(productId);
            if (wishlisted !== next.includes(productId)) set({ ids: wishlisted ? [...get().ids, productId] : get().ids.filter((id) => id !== productId) });
          } catch {
            set({ ids });
            throw new Error('Could not update wishlist');
          }
        }
        return next.includes(productId);
      },
      has: (productId) => get().ids.includes(productId),
      clear: () => set({ ids: [] }),
    }),
    { name: 'aura-wishlist' },
  ),
);
