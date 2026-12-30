import { StorefrontProvider } from '@/components/storefront/StorefrontContext';
import { StoreHeader } from '@/components/layout/StoreHeader';
import { StoreFooter } from '@/components/layout/StoreFooter';
import { CartWishlistDrawer } from '@/components/layout/CartWishlistDrawer';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { CustomerAuthModal } from '@/components/storefront/CustomerAuthModal';

export default function StorefrontLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <StorefrontProvider>
      <StoreHeader />
      <div className="cc-content">{children}</div>
      <StoreFooter />
      <CartWishlistDrawer />
      <CustomerAuthModal />
      <MobileBottomNav />
    </StorefrontProvider>
  );
}
