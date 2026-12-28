import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CartLine {
  key: string; // productId + selected option value ids
  productId: string;
  slug: string;
  name: string;
  image: string;
  price: number; // unit price incl. option deltas (cents)
  compareAtPrice: number | null;
  quantity: number;
  options: { optionId: string; valueId: string; name: string; value: string }[];
  stock: number | null;
}

interface CartState {
  lines: CartLine[];
  add: (line: Omit<CartLine, 'key'>) => void;
  remove: (key: string) => void;
  setQuantity: (key: string, quantity: number) => void;
  clear: () => void;
  coupon: { code: string } | null;
  setCoupon: (code: string | null) => void;
}

export const cartKey = (productId: string, options: { optionId: string; valueId: string }[]) =>
  [productId, ...options.map((o) => o.valueId).sort()].join('|');

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      coupon: null,
      add: (line) => {
        const key = cartKey(line.productId, line.options);
        const existing = get().lines.find((l) => l.key === key);
        if (existing) {
          set({ lines: get().lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(l.quantity + line.quantity, 99) } : l)) });
        } else {
          set({ lines: [...get().lines, { ...line, key }] });
        }
      },
      remove: (key) => set({ lines: get().lines.filter((l) => l.key !== key) }),
      setQuantity: (key, quantity) =>
        set({
          lines: quantity <= 0 ? get().lines.filter((l) => l.key !== key) : get().lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(quantity, 99) } : l)),
        }),
      clear: () => set({ lines: [], coupon: null }),
      setCoupon: (code) => set({ coupon: code ? { code } : null }),
    }),
    { name: 'aura-cart' },
  ),
);

export const selectCartCount = (s: CartState) => s.lines.reduce((n, l) => n + l.quantity, 0);
export const selectCartSubtotal = (s: CartState) => s.lines.reduce((n, l) => n + l.price * l.quantity, 0);
