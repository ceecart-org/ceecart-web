import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/security/rbac';
import { listAdminCategories, listAdminContent } from '@/lib/services/admin-service';
import { AdminShell } from '@/components/admin/AdminShell';
import { ContentManager } from '@/components/admin/ContentManager';

export const dynamic = 'force-dynamic';

export default async function AdminContentPage() {
  let admin;
  try {
    admin = await requireAdmin('settings:write');
  } catch {
    redirect('/admin/login');
  }

  const [{ offers, faqs }, categories] = await Promise.all([
    listAdminContent(),
    listAdminCategories(),
  ]);

  return (
    <AdminShell adminName={admin.fullName} adminEmail={admin.email} roleName={admin.roleName}>
      <ContentManager
        initialOffers={offers}
        initialFaqs={faqs}
        categories={categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug }))}
      />
    </AdminShell>
  );
}
