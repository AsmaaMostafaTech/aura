import { useEffect } from 'react';
import { CartDrawer, SearchOverlay } from './Footer';
import { CartEffects } from '@/components/cart/CartEffects';
import { QuickViewModal } from '@/components/product/QuickViewModal';
import { AssistantPanel, AssistantLauncher } from '@/components/assistant';
import { useAuthStore } from '@/store/auth';
import { useWishlistStore } from '@/store/wishlist';

/** Global chrome: drawers, overlays, the assistant and cross-cutting side effects. */
export function GlobalOverlays() {
  const hydrateWishlist = useWishlistStore((s) => s.hydrate);
  const user = useAuthStore((s) => s.user);
  useEffect(() => {
    if (user) hydrateWishlist();
  }, [user, hydrateWishlist]);
  return (
    <>
      <CartDrawer />
      <SearchOverlay />
      <QuickViewModal />
      <CartEffects />
      <AssistantLauncher />
      <AssistantPanel />
    </>
  );
}
