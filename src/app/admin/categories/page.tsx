import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/security/rbac';
import { listAdminCategories } from '@/lib/services/admin-service';
import { AdminShell } from '@/components/admin/AdminShell';
import { CategoriesManager } from '@/components/admin/CategoriesManager';

export const dynamic = 'force-dynamic';

export default async function AdminCategoriesPage() {
  let admin;
  try {
    admin = await requireAdmin('categories:write');
  } catch {
    redirect('/admin/login');
  }

  const categories = await listAdminCategories();

  return (
    <AdminShell adminName={admin.fullName} adminEmail={admin.email} roleName={admin.roleName}>
      <CategoriesManager initialCategories={categories} />
    </AdminShell>
  );
}
