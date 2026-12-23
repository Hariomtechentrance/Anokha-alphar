import type { Metadata } from "next";
import { CheckoutForm } from "@/components/shop/CheckoutForm";
import { getCurrentUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const s = getSettings();
  const user = await getCurrentUser();
  return (
    <CheckoutForm
      settings={{
        storeOpen: s.store_open,
        enableCod: s.enable_cod,
        enableUpi: s.enable_upi,
        enablePickup: s.enable_pickup,
        address: s.address,
        deliveryEta: s.delivery_eta,
        upiId: s.upi_id,
      }}
      user={user ? { name: user.name, email: user.email, phone: user.phone } : null}
    />
  );
}
