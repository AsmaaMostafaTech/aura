import { Suspense, lazy, useEffect, type ReactNode } from 'react';
import { Routes, Route, useLocation, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { AnnouncementBar, Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { GlobalOverlays } from '@/components/layout/GlobalOverlays';
import { SmoothScroll, scrollToTop } from '@/components/layout/SmoothScroll';
import { CustomCursor } from '@/components/layout/CustomCursor';
import { ToastProvider } from '@/components/ui/Toast';
import { PageLoader } from '@/components/ui/primitives';
import { useAuthStore, selectIsAdmin } from '@/store/auth';
import { useThemeStore } from '@/store/theme';
import { configApi } from '@/services';

// Pages built in parallel — lazy loaded for code-splitting.
const HomePage = lazy(() => import('@/pages/HomePage'));
const ShopPage = lazy(() => import('@/pages/ShopPage'));
const ProductPage = lazy(() => import('@/pages/ProductPage'));
const WishlistPage = lazy(() => import('@/pages/WishlistPage'));
const BagPage = lazy(() => import('@/pages/BagPage'));
const CheckoutPage = lazy(() => import('@/pages/CheckoutPage'));
const OrderConfirmationPage = lazy(() => import('@/pages/OrderConfirmationPage'));
const AccountPage = lazy(() => import('@/pages/account/AccountPage'));
const OrderDetailPage = lazy(() => import('@/pages/account/OrderDetailPage'));
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'));
const SignupPage = lazy(() => import('@/pages/auth/SignupPage'));
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/pages/auth/ResetPasswordPage'));
const RoomExplorerPage = lazy(() => import('@/pages/RoomExplorerPage'));
const PlannerPage = lazy(() => import('@/pages/PlannerPage'));
const DesignIntelligencePage = lazy(() => import('@/pages/DesignIntelligencePage'));
const AdminApp = lazy(() => import('@/pages/admin/AdminApp'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

const ease = [0.16, 1, 0.3, 1] as const;

export function App() {
  const location = useLocation();
  const init = useAuthStore((s) => s.init);
  const status = useAuthStore((s) => s.status);
  const isAdminRoute = location.pathname.startsWith('/admin');
  useThemeStore((s) => s.theme); // subscribe so toggles re-render

  useEffect(() => {
    init();
  }, [init]);

  useEffect(() => {
    scrollToTop(true);
  }, [location.pathname]);

  return (
    <ToastProvider>
      <SmoothScroll />
      <CustomCursor />
      <GoogleAuthBridge />
      {status === 'loading' ? (
        <PageLoader />
      ) : isAdminRoute ? (
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/admin/*" element={<AdminApp />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      ) : (
        <div className="flex min-h-screen flex-col">
          <AnnouncementBar />
          <Navbar />
          <main className="flex-1">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={location.pathname} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8, transition: { duration: 0.25 } }} transition={{ duration: 0.55, ease }} className="relative">
                <Suspense fallback={<RouteFallback />}>
                  <Routes location={location}>
                    <Route index element={<HomePage />} />
                    <Route path="shop" element={<ShopPage />} />
                    <Route path="collections/:slug" element={<ShopPage />} />
                    <Route path="product/:slug" element={<ProductPage />} />
                    <Route path="rooms" element={<RoomExplorerPage />} />
                    <Route path="rooms/:slug" element={<RoomExplorerPage />} />
                    <Route path="planner" element={<PlannerPage />} />
                    <Route path="design-intelligence" element={<DesignIntelligencePage />} />
                    <Route path="assistant" element={<Navigate to="/design-intelligence" replace />} />
                    <Route path="auth" element={<Navigate to="/login" replace />} />
                    <Route path="wishlist" element={<WishlistPage />} />
                    <Route path="bag" element={<BagPage />} />
                    <Route path="login" element={<LoginPage />} />
                    <Route path="signup" element={<SignupPage />} />
                    <Route path="forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="reset-password" element={<ResetPasswordPage />} />
                    <Route element={<RequireAuth />}>
                      <Route path="checkout" element={<CheckoutPage />} />
                      <Route path="order/:id/confirmation" element={<OrderConfirmationPage />} />
                      <Route path="account" element={<AccountPage />} />
                      <Route path="account/orders/:id" element={<OrderDetailPage />} />
                    </Route>
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
              </motion.div>
            </AnimatePresence>
          </main>
          <Footer />
        </div>
      )}
      <GlobalOverlays />
    </ToastProvider>
  );
}

function RouteFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <motion.div className="h-px w-24 bg-accent" animate={{ scaleX: [0, 1, 0], opacity: [0, 1, 0] }} transition={{ duration: 1.2, repeat: Infinity }} style={{ transformOrigin: 'left' }} />
    </div>
  );
}

function RequireAuth() {
  const status = useAuthStore((s) => s.status);
  const location = useLocation();
  if (status === 'anon') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

/** After Google OAuth the API has set the cookie; refresh the session and continue. */
function GoogleAuthBridge() {
  const location = useLocation();
  const navigate = useNavigate();
  const refresh = useAuthStore((s) => s.refresh);
  useEffect(() => {
    if (location.pathname !== '/auth/google/success') return;
    refresh().finally(() => navigate('/', { replace: true }));
  }, [location.pathname, refresh, navigate]);
  return null;
}

/** Admin guard used inside AdminApp. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const status = useAuthStore((s) => s.status);
  const isAdmin = useAuthStore(selectIsAdmin);
  const location = useLocation();
  const { data: config } = useQuery({ queryKey: ['config'], queryFn: configApi.get, staleTime: 60_000 });
  void config;
  if (status === 'anon') return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!isAdmin) return <NotFoundPage />;
  return <>{children}</>;
}
