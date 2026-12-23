"use client";

import { Menu, PackageSearch, ShoppingBag, User, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/ui/bits";
import { useCart } from "./CartProvider";
import { NotificationBell } from "./NotificationBell";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/menu", label: "Menu" },
  { href: "/menu?category=litti-chokha", label: "Litti Chokha" },
  { href: "/menu?category=malpua", label: "Malpua" },
  { href: "/menu?category=thekua", label: "Thekua" },
];

export function Header({
  storeName,
  announcement,
  storeOpen,
  user,
}: {
  storeName: string;
  announcement: string;
  storeOpen: boolean;
  user: { name: string; role: string } | null;
}) {
  const { count, ready } = useCart();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();

  const params = useSearchParams();
  const isActive = (href: string) => {
    const [p, q] = href.split("?");
    if (p !== pathname) return false;
    const category = params.get("category");
    if (p === "/menu") return q ? q === `category=${category}` : !category;
    return true;
  };

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      {!storeOpen ? (
        <div className="bg-chili-600 px-4 py-2 text-center text-xs font-semibold text-white sm:text-sm">
          We&apos;re closed for orders right now. You can browse the menu and order when we reopen.
        </div>
      ) : (
        announcement && (
          <div className="relative overflow-hidden bg-maroon-deep px-4 py-2 text-center text-xs font-medium tracking-wide text-gold-light sm:text-sm">
            <span className="relative">{announcement}</span>
          </div>
        )
      )}
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${
          scrolled ? "border-b border-line/70 bg-cream/85 shadow-sm backdrop-blur-xl" : "bg-cream"
        }`}
      >
        <div className="container-x flex h-16 items-center gap-4 sm:h-[76px]">
          <Logo name={storeName} className="h-10 sm:h-[52px]" />

          <nav className="ml-8 hidden items-center gap-1 lg:flex" aria-label="Main">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`rounded-full px-3.5 py-2 text-sm font-medium transition hover:bg-brand-50 hover:text-maroon ${
                  isActive(n.href) ? "bg-brand-50 text-maroon" : "text-ink-soft"
                }`}
                aria-current={isActive(n.href) ? "page" : undefined}
              >
                {n.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <Link href="/track" className="btn btn-ghost hidden px-3 sm:inline-flex" title="Track order">
              <PackageSearch className="size-5" />
              <span className="hidden xl:inline">Track order</span>
            </Link>
            {user?.role === "customer" && <NotificationBell />}
            <Link
              href={user ? (user.role === "admin" ? "/admin" : "/account") : "/login"}
              className="btn btn-ghost px-3"
              title={user ? "My account" : "Log in"}
            >
              <User className="size-5" />
              <span className="hidden max-w-28 truncate md:inline">{user ? user.name.split(" ")[0] : "Login"}</span>
            </Link>
            <Link href="/cart" className="btn relative bg-maroon pr-4 pl-3.5 text-cream hover:bg-maroon-deep" aria-label={`Cart, ${count} items`}>
              <ShoppingBag className="size-5" />
              <span className="hidden sm:inline">Cart</span>
              {ready && count > 0 && (
                <span
                  key={count}
                  className="absolute -top-1.5 -right-1.5 grid size-6 animate-pop place-items-center rounded-full bg-gold text-[11px] font-bold text-maroon-deep ring-2 ring-cream"
                >
                  {count}
                </span>
              )}
            </Link>
            <button
              className="btn btn-ghost px-2.5 lg:hidden"
              onClick={() => setOpen((o) => !o)}
              aria-label="Open menu"
              aria-expanded={open}
            >
              {open ? <X className="size-6" /> : <Menu className="size-6" />}
            </button>
          </div>
        </div>

        {open && (
          <div className="animate-fade-up border-t border-line bg-cream lg:hidden">
            <nav className="container-x flex flex-col py-3" aria-label="Mobile">
              {[...NAV, { href: "/track", label: "Track your order" }].map((n) => (
                <Link key={n.href} href={n.href} className="rounded-xl px-3 py-3 font-medium hover:bg-brand-50">
                  {n.label}
                </Link>
              ))}
            </nav>
          </div>
        )}
      </header>
    </>
  );
}
