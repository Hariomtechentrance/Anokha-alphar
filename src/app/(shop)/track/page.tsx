import { PackageSearch } from "lucide-react";
import type { Metadata } from "next";
import { TrackForm } from "@/components/shop/TrackForm";

export const metadata: Metadata = { title: "Track your order" };

export default function TrackPage() {
  return (
    <div className="container-x flex min-h-[60vh] items-center justify-center py-14">
      <div className="card w-full max-w-md p-7 sm:p-9">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-700">
          <PackageSearch className="size-7" />
        </div>
        <h1 className="mt-5 text-center font-display text-3xl font-semibold">Track your order</h1>
        <p className="mt-2 text-center text-sm text-ink-soft">Enter the order number from your confirmation and the phone number you used.</p>
        <TrackForm />
      </div>
    </div>
  );
}
