import { ActiveOrderBar } from "@/components/shop/ActiveOrderBar";
import { CartProvider } from "@/components/shop/CartProvider";
import { Footer } from "@/components/shop/Footer";
import { Header } from "@/components/shop/Header";
import { getCurrentUser } from "@/lib/auth";
import { orderUpdateCopy } from "@/lib/order-copy";
import { activeOrderForUser } from "@/lib/orders";
import { getSettings } from "@/lib/settings";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const settings = getSettings();
  const user = await getCurrentUser();
  const active = user?.role === "customer" ? activeOrderForUser(user.id) : undefined;
  return (
    <CartProvider>
      <div className="flex min-h-dvh flex-col">
        <Header
          storeName={settings.store_name}
          announcement={settings.announcement}
          storeOpen={settings.store_open}
          user={user ? { name: user.name, role: user.role } : null}
        />
        <main className="flex-1">{children}</main>
        <Footer settings={settings} />
        {active && (
          <ActiveOrderBar
            initial={{
              token: active.access_token,
              status: active.status,
              title: orderUpdateCopy(active.status, active, settings).title,
              eta_at: active.eta_at,
              fulfillment: active.fulfillment,
            }}
          />
        )}
      </div>
    </CartProvider>
  );
}
