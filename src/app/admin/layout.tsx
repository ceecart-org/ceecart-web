import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: {
    default: 'CeeCart Admin',
    template: '%s | CeeCart Admin',
  },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg)' }}>
      {children}
    </div>
  );
}
