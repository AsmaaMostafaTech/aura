import { create } from 'zustand';

interface UiState {
  cartOpen: boolean;
  searchOpen: boolean;
  assistantOpen: boolean;
  mobileNavOpen: boolean;
  quickView: string | null; // product slug
  cartEvent: ((p: { x: number; y: number; image: string }) => void) | null;
  setCartOpen: (v: boolean) => void;
  setSearchOpen: (v: boolean) => void;
  setAssistantOpen: (v: boolean) => void;
  setMobileNavOpen: (v: boolean) => void;
  setQuickView: (slug: string | null) => void;
  setCartEvent: (fn: ((p: { x: number; y: number; image: string }) => void) | null) => void;
}

export const useUiStore = create<UiState>((set) => ({
  cartOpen: false,
  searchOpen: false,
  assistantOpen: false,
  mobileNavOpen: false,
  quickView: null,
  cartEvent: null,
  setCartOpen: (cartOpen) => set({ cartOpen }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  setAssistantOpen: (assistantOpen) => set({ assistantOpen }),
  setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
  setQuickView: (quickView) => set({ quickView }),
  setCartEvent: (cartEvent) => set({ cartEvent }),
}));
