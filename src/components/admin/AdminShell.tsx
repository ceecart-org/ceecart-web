'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ExternalLink,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { AdminConfirmModal } from '@/components/admin/AdminConfirmModal';

interface AdminShellProps {
  adminName: string;
  adminEmail: string;
  roleName: string;
  children: React.ReactNode;
}

const NAV_GROUPS = [
  {
    label: 'Dashboard',
    items: [{ href: '/admin', label: 'Overview', icon: LayoutDashboard }],
  },
  {
    label: 'Catalog & Storefront',
    items: [
      { href: '/admin/products', label: 'Products', icon: Package },
      { href: '/admin/categories', label: 'Categories', icon: Layers },
      { href: '/admin/banners', label: 'Hero Banners', icon: ImageIcon },
      { href: '/admin/content', label: 'Offers & FAQs', icon: FileText },
    ],
  },
  {
    label: 'Operations',
    items: [
      { href: '/admin/orders', label: 'Orders', icon: ShoppingBag },
      { href: '/admin/customers', label: 'Customers', icon: Users },
      { href: '/admin/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function AdminShell({ adminName, adminEmail, roleName, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/admin/auth/logout', { method: 'POST' });
      router.push('/admin/login');
      router.refresh();
    } finally {
      setLoggingOut(false);
      setLogoutModalOpen(false);
    }
  };

  return (
    <>
      <header className="adm-header">
        <div className="adm-header-inner">
          <div className="adm-brand">
            <Link href="/admin" className="adm-logo-pill">
              <Image
                src="/images/ceecart-logo.png"
                alt="CeeCart Admin"
                width={126}
                height={32}
                priority
              />
            </Link>
            <span className="adm-console-tag">Admin Console</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Link
              href="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '13px',
                fontWeight: 700,
                color: '#e6f2ea',
              }}
            >
              <span>View storefront</span>
              <ExternalLink size={14} />
            </Link>

            <button
              type="button"
              className="adm-mobile-toggle"
              onClick={() => setMobileNavOpen((o) => !o)}
              aria-expanded={mobileNavOpen}
              aria-label="Toggle admin navigation"
            >
              {mobileNavOpen ? <X size={16} /> : <Menu size={16} />}
              <span>Menu</span>
            </button>
          </div>
        </div>
      </header>

      <div className="adm-shell">
        <aside className={`adm-sidebar ${mobileNavOpen ? 'open' : ''}`}>
          <div className="adm-profile">
            <span className="adm-role-pill">{roleName}</span>
            <div style={{ fontWeight: 800, fontSize: '15px', marginTop: '6px' }}>{adminName}</div>
            <div
              style={{
                fontSize: '12px',
                color: 'var(--muted)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {adminEmail}
            </div>
          </div>

          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="adm-nav-group-label">{group.label}</div>
              <nav className="adm-nav" aria-label={group.label}>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={active ? 'active' : ''}
                      onClick={() => setMobileNavOpen(false)}
                    >
                      <Icon size={17} strokeWidth={2} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          ))}

          <div className="adm-sidebar-foot">
            <button
              type="button"
              className="adm-signout"
              onClick={() => setLogoutModalOpen(true)}
            >
              <LogOut size={16} />
              <span>Sign out</span>
            </button>
          </div>
        </aside>

        <main className="adm-main">{children}</main>
      </div>

      <AdminConfirmModal
        open={logoutModalOpen}
        title="Sign out of Admin Console?"
        message="You will be signed out of your administrator session and redirected to the login page."
        confirmLabel="Sign out"
        variant="danger"
        icon="logout"
        busy={loggingOut}
        onConfirm={() => void handleLogout()}
        onCancel={() => setLogoutModalOpen(false)}
      />
    </>
  );
}
