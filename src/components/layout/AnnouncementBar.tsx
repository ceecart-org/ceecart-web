import Link from 'next/link';

export function AnnouncementBar() {
  return (
    <div className="cc-top">
      <div className="wrap">
        <div>Everyday essentials. Extraordinary value. &nbsp; • &nbsp; Shop from just 1 item</div>
        <div>
          <Link href="/orders/track">Track order</Link>
          <Link href="/shipping-returns">Help centre</Link>
          <Link href="/contact">Contact us</Link>
          <span> &nbsp; | &nbsp; INR ₹</span>
        </div>
      </div>
    </div>
  );
}
