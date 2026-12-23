import Link from "next/link";
import { PAYMENT_STATUS_META, STATUS_META, statusLabel } from "@/lib/format";
import type { OrderStatus, PaymentStatus } from "@/lib/types";

const BRAND_NAME = "Anokha Alpahar";

export function LogoMark({ className = "size-9" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/brand/icon.svg" alt="" aria-hidden className={className} width={64} height={64} />;
}

/** The brand lockup. Uses the drawn logo files, or a text version if the store has been renamed in Settings. */
export function Logo({
  name,
  href = "/",
  light = false,
  className = "h-11",
}: {
  name: string;
  href?: string;
  light?: boolean;
  className?: string;
}) {
  const isBrand = name.trim().toLowerCase() === BRAND_NAME.toLowerCase();
  const [first, ...rest] = name.split(" ");
  return (
    <Link href={href} className="group flex shrink-0 items-center gap-2.5" aria-label={`${name} home`}>
      {isBrand ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={light ? "/brand/logo-horizontal-light.svg" : "/brand/logo-horizontal.svg"}
          alt={name}
          width={1338}
          height={512}
          className={`w-auto transition-transform duration-300 group-hover:scale-[1.02] ${className}`}
        />
      ) : (
        <>
          <LogoMark className="size-10 transition-transform duration-500 group-hover:rotate-[-12deg]" />
          <span className={`font-display text-xl leading-none font-semibold tracking-tight ${light ? "text-cream" : "text-maroon"}`}>
            {first} <span className={light ? "text-gold" : "text-gold-dark"}>{rest.join(" ")}</span>
          </span>
        </>
      )}
    </Link>
  );
}

export function VegMark({ veg = true, className = "" }: { veg?: boolean; className?: string }) {
  const color = veg ? "border-leaf-600" : "border-chili-600";
  const dot = veg ? "bg-leaf-600" : "bg-chili-600";
  return (
    <span
      className={`inline-grid size-4 place-items-center rounded-[3px] border-[1.5px] bg-white ${color} ${className}`}
      title={veg ? "Vegetarian" : "Non-vegetarian"}
      aria-label={veg ? "Vegetarian" : "Non-vegetarian"}
    >
      <span className={`size-2 rounded-full ${dot}`} />
    </span>
  );
}

export function StatusBadge({ status, fulfillment }: { status: OrderStatus; fulfillment?: "delivery" | "pickup" }) {
  const meta = STATUS_META[status] ?? STATUS_META.pending;
  return (
    <span className={`chip ${meta.tone}`}>
      <span className={`size-1.5 rounded-full ${meta.dot}`} />
      {statusLabel(status, fulfillment)}
    </span>
  );
}

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  const meta = PAYMENT_STATUS_META[status];
  return <span className={`chip ${meta.tone}`}>{meta.label}</span>;
}

export { ProductImage } from "./ProductImage";

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <div className="mb-4 grid size-16 place-items-center rounded-full bg-brand-50 text-brand-700">{icon}</div>
      <h3 className="font-display text-xl font-semibold">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-sm text-ink-soft">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
