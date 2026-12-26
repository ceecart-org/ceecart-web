import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/security/rbac';
import { getCheckoutConfig } from '@/lib/services/checkout-settings-service';
import { AdminShell } from '@/components/admin/AdminShell';
import { AdminSettingsForm } from '@/components/admin/AdminSettingsForm';
import { AdminCheckoutSettingsForm } from '@/components/admin/AdminCheckoutSettingsForm';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    redirect('/admin/login');
  }

  const checkoutConfig = await getCheckoutConfig();

  return (
    <AdminShell adminName={admin.fullName} adminEmail={admin.email} roleName={admin.roleName}>
      <div className="adm-page-head">
        <div>
          <h1>Admin Settings</h1>
          <p>Update your administrator credentials, COD advance payment rules, and shipping.</p>
        </div>
      </div>

      <AdminSettingsForm initialName={admin.fullName} initialEmail={admin.email} />
      <AdminCheckoutSettingsForm initialConfig={checkoutConfig} />
    </AdminShell>
  );
}
