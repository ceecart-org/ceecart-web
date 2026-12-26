import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/security/rbac';
import { listAdminBanners, listAdminCategories } from '@/lib/services/admin-service';
import { AdminShell } from '@/components/admin/AdminShell';
import { BannersManager } from '@/components/admin/BannersManager';

export const dynamic = 'force-dynamic';

export default async function AdminBannersPage() {
  let admin;
  try {
    admin = await requireAdmin('banners:write');
  } catch {
    redirect('/admin/login');
  }

  const [banners, categories] = await Promise.all([
    listAdminBanners(),
    listAdminCategories(),
  ]);

  return (
    <AdminShell adminName={admin.fullName} adminEmail={admin.email} roleName={admin.roleName}>
      <BannersManager
        initialBanners={banners}
        categories={categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug }))}
      />
    </AdminShell>
  );
}
