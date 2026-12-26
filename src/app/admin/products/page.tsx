import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/security/rbac';
import { listAdminCategories, listAdminProducts } from '@/lib/services/admin-service';
import { AdminShell } from '@/components/admin/AdminShell';
import { ProductsManager } from '@/components/admin/ProductsManager';

export const dynamic = 'force-dynamic';

export default async function AdminProductsPage() {
  let admin;
  try {
    admin = await requireAdmin('products:read');
  } catch {
    redirect('/admin/login');
  }

  const [products, categories] = await Promise.all([
    listAdminProducts(),
    listAdminCategories(),
  ]);

  return (
    <AdminShell adminName={admin.fullName} adminEmail={admin.email} roleName={admin.roleName}>
      <ProductsManager
        initialProducts={products}
        categories={categories.map((c) => ({
          id: c.id,
          parent_id: c.parent_id,
          name: c.name,
        }))}
      />
    </AdminShell>
  );
}
