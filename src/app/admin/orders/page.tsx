import { redirect } from 'next/navigation';
import { ShoppingBag } from 'lucide-react';
import { requireAdmin } from '@/lib/security/rbac';
import { listAdminOrders } from '@/lib/services/admin-service';
import { AdminShell } from '@/components/admin/AdminShell';
import { formatINR, toPaise } from '@/lib/utils/money';

export const dynamic = 'force-dynamic';

export default async function AdminOrdersPage() {
  let admin;
  try {
    admin = await requireAdmin('orders:read');
  } catch {
    redirect('/admin/login');
  }

  const orders = await listAdminOrders();

  return (
    <AdminShell adminName={admin.fullName} adminEmail={admin.email} roleName={admin.roleName}>
      <div className="adm-page-head">
        <div>
          <h1>Orders</h1>
          <p>View and track all customer and guest orders.</p>
        </div>
        <span className="adm-badge neutral">{orders.length} orders</span>
      </div>

      <div className="adm-card">
        {orders.length === 0 ? (
          <div className="adm-empty">
            <ShoppingBag size={32} color="var(--green)" style={{ margin: '0 auto' }} />
            <p>No orders found in TiDB.</p>
          </div>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Status</th>
                  <th>Payment method</th>
                  <th>Payment status</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td style={{ fontWeight: 700 }}>{o.order_number}</td>
                    <td>
                      <span
                        className={`adm-badge ${
                          o.order_status === 'delivered'
                            ? 'green'
                            : o.order_status === 'cancelled'
                              ? 'red'
                              : 'amber'
                        }`}
                      >
                        {o.order_status}
                      </span>
                    </td>
                    <td style={{ textTransform: 'uppercase' }}>{o.payment_method}</td>
                    <td>{o.payment_status}</td>
                    <td style={{ fontWeight: 700 }}>
                      {formatINR(toPaise(Number(o.total_amount)))}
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
