import { redirect } from 'next/navigation';
import { Users } from 'lucide-react';
import { requireAdmin } from '@/lib/security/rbac';
import { listAdminCustomers } from '@/lib/services/admin-service';
import { AdminShell } from '@/components/admin/AdminShell';

export const dynamic = 'force-dynamic';

export default async function AdminCustomersPage() {
  let admin;
  try {
    admin = await requireAdmin('customers:read');
  } catch {
    redirect('/admin/login');
  }

  const customers = await listAdminCustomers();

  return (
    <AdminShell adminName={admin.fullName} adminEmail={admin.email} roleName={admin.roleName}>
      <div className="adm-page-head">
        <div>
          <h1>Customers</h1>
          <p>Registered customer accounts in CeeCart.</p>
        </div>
        <span className="adm-badge neutral">{customers.length} customers</span>
      </div>

      <div className="adm-card">
        {customers.length === 0 ? (
          <div className="adm-empty">
            <Users size={32} color="var(--green)" style={{ margin: '0 auto' }} />
            <p>No registered customers yet.</p>
          </div>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Verification</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontWeight: 700 }}>{c.name}</td>
                    <td>{c.email}</td>
                    <td>{c.phone ?? '—'}</td>
                    <td>
                      <span className={`adm-badge ${c.email_verified_at ? 'green' : 'neutral'}`}>
                        {c.email_verified_at ? 'Verified' : 'Unverified'}
                      </span>
                    </td>
                    <td>
                      <span className={`adm-badge ${c.is_active === 1 ? 'green' : 'red'}`}>
                        {c.is_active === 1 ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
