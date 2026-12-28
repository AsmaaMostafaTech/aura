import { Route, Routes, Link } from 'react-router-dom';
import { RequireAdmin } from '@/App';
import { AdminLayout } from './AdminLayout';
import OverviewPage from './OverviewPage';
import AnalyticsPage from './AnalyticsPage';
import ProductsPage from './ProductsPage';
import ProductEditPage from './ProductEditPage';
import CategoriesPage from './CategoriesPage';
import InventoryPage from './InventoryPage';
import OrdersPage from './OrdersPage';
import OrderDetailPage from './OrderDetailPage';
import CustomersPage from './CustomersPage';
import DiscountsPage from './DiscountsPage';
import ReviewsPage from './ReviewsPage';
import RoomsPage from './RoomsPage';
import RoomEditPage from './RoomEditPage';
import { AdminPageHeader } from './AdminPageHeader';

function AdminNotFound() {
  return (
    <AdminPageHeader eyebrow="Back office" title="Section not found" description="The page you are looking for does not exist." actions={<Link to="/admin" className="text-[13px] font-semibold uppercase tracking-[0.14em] text-accent">Back to overview</Link>} />
  );
}

/** Admin back office: guarded layout with nested section routes. */
export default function AdminApp() {
  return (
    <RequireAdmin>
      <AdminLayout>
        <Routes>
          <Route index element={<OverviewPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="products/new" element={<ProductEditPage />} />
          <Route path="products/:id/edit" element={<ProductEditPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="discounts" element={<DiscountsPage />} />
          <Route path="reviews" element={<ReviewsPage />} />
          <Route path="rooms" element={<RoomsPage />} />
          <Route path="rooms/new" element={<RoomEditPage />} />
          <Route path="rooms/:id/edit" element={<RoomEditPage />} />
          <Route path="*" element={<AdminNotFound />} />
        </Routes>
      </AdminLayout>
    </RequireAdmin>
  );
}
