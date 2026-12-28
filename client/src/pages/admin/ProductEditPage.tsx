import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import type { ProductDetail } from '@shared/types';
import { ErrorState, Skeleton, useToast } from '@/components/ui';
import { adminApi } from '@/services';
import { errorMessage } from '@/components/admin/lib';
import type { ProductPayload } from '@/components/admin/productSchema';
import { ProductForm } from './ProductForm';
import { AdminBackLink } from './AdminPageHeader';

export default function ProductEditPage() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const categoriesQ = useQuery({ queryKey: ['admin', 'categories'], queryFn: adminApi.categories });
  const productQ = useQuery({ queryKey: ['admin', 'product', id], queryFn: () => adminApi.product(id!), enabled: !!id });

  const save = useMutation({
    mutationFn: (payload: ProductPayload) => (id ? adminApi.updateProduct(id, payload) : adminApi.createProduct(payload)),
    onSuccess: (p) => {
      toast({ title: isNew ? 'Product created' : 'Product saved', description: p.name, kind: 'success' });
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      navigate('/admin/products');
    },
    onError: (err) => toast({ title: isNew ? 'Product not created' : 'Product not saved', description: errorMessage(err), kind: 'error' }),
  });

  if (productQ.error) return <ErrorState message={errorMessage(productQ.error, 'Product not found')} onRetry={() => void productQ.refetch()} className="py-24" />;
  if (!isNew && (productQ.isLoading || !productQ.data)) return <EditSkeleton />;
  if (categoriesQ.error) return <ErrorState message={errorMessage(categoriesQ.error, 'Categories could not be loaded')} onRetry={() => void categoriesQ.refetch()} className="py-24" />;

  return (
    <div className="space-y-6">
      <AdminBackLink to="/admin/products">Products</AdminBackLink>
      <ProductForm
        product={isNew ? undefined : productQ.data as ProductDetail}
        categories={categoriesQ.data ?? []}
        saving={save.isPending}
        onCancel={() => navigate('/admin/products')}
        onSave={async (payload) => { await save.mutateAsync(payload); }}
      />
    </div>
  );
}

function EditSkeleton() {
  return <div className="grid grid-cols-1 gap-10 xl:grid-cols-3"><div className="space-y-8 xl:col-span-2"><Skeleton className="h-10 w-72" /><Skeleton className="h-64 w-full" /><Skeleton className="h-96 w-full" /></div><Skeleton className="h-[420px]" /></div>;
}
