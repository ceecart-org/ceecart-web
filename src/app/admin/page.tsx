import { redirect } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  Banknote,
  CreditCard,
  Image as ImageIcon,
  Layers,
  Package,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import { requireAdmin } from '@/lib/security/rbac';
import { getAdminDashboardStats } from '@/lib/services/admin-service';
import { AdminShell } from '@/components/admin/AdminShell';
import { formatINR } from '@/lib/utils/money';

export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage() {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    redirect('/admin/login');
  }

  const stats = await getAdminDashboardStats();

  const kpis = [
    {
      label: 'Gross sales',
      value: formatINR(stats.grossSalesPaise),
      sub: `${stats.totalOrders} total orders`,
      icon: TrendingUp,
    },
    {
      label: 'Online collected',
      value: formatINR(stats.collectedOnlinePaise),
      sub: 'Verified PayU payments',
      icon: CreditCard,
    },
    {
      label: 'COD advance',
      value: formatINR(stats.codAdvancePaise),
      sub: `${formatINR(stats.remainingCodPaise)} remaining COD`,
      icon: Banknote,
    },
    {
      label: 'Pending orders',
      value: String(stats.pendingOrders),
      sub: 'Awaiting processing',
      icon: ShoppingBag,
    },
    {
      label: 'Active products',
      value: `${stats.activeProducts} / ${stats.totalProducts}`,
      sub: 'Published in catalog',
      icon: Package,
    },
    {
      label: 'Stock alerts',
      value: `${stats.lowStockProducts} low · ${stats.outOfStockProducts} out`,
      sub: 'Inventory health',
      icon: AlertTriangle,
    },
    {
      label: 'Categories & banners',
      value: `${stats.totalCategories} cat · ${stats.activeBanners} banners`,
      sub: 'Active storefront layout',
      icon: Layers,
    },
    {
      label: 'Customers',
      value: String(stats.totalCustomers),
      sub: 'Registered accounts',
      icon: Users,
    },
  ];

  return (
    <AdminShell
      adminName={admin.fullName}
      adminEmail={admin.email}
      roleName={admin.roleName}
    >
      <div className="adm-page-head">
        <div>
          <h1>Dashboard Overview</h1>
          <p>Real-time store metrics calculated directly from TiDB.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Link href="/admin/products" className="cc-btn">
            <Package size={16} />
            Manage products
          </Link>
          <Link href="/admin/banners" className="cc-btn outline">
            <ImageIcon size={16} />
            Manage banners
          </Link>
        </div>
      </div>

      <div className="adm-kpi-grid">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="adm-kpi">
              <div>
                <div className="adm-kpi-label">{item.label}</div>
                <div className="adm-kpi-value">{item.value}</div>
                <div className="adm-kpi-sub">{item.sub}</div>
              </div>
              <div className="adm-kpi-icon">
                <Icon size={19} strokeWidth={2} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="adm-card">
        <div className="adm-card-head">
          <h2>Recent orders</h2>
          <Link href="/admin/orders" className="cc-linkbtn">
            View all orders →
          </Link>
        </div>

        {stats.recentOrders.length === 0 ? (
          <div className="adm-empty">
            <ShoppingBag size={30} color="var(--green)" style={{ margin: '0 auto' }} />
            <p>No orders have been placed yet.</p>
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
                {stats.recentOrders.map((o) => (
                  <tr key={o.id}>
                    <td style={{ fontWeight: 700 }}>{o.orderNumber}</td>
                    <td>
                      <span
                        className={`adm-badge ${
                          o.orderStatus === 'delivered'
                            ? 'green'
                            : o.orderStatus === 'cancelled'
                              ? 'red'
                              : 'amber'
                        }`}
                      >
                        {o.orderStatus}
                      </span>
                    </td>
                    <td style={{ textTransform: 'uppercase' }}>{o.paymentMethod}</td>
                    <td>{o.paymentStatus}</td>
                    <td style={{ fontWeight: 700 }}>{formatINR(o.totalPaise)}</td>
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
