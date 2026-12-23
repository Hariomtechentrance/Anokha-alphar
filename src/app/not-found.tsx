import Link from "next/link";
import { LogoMark } from "@/components/ui/bits";

export default function NotFound() {
  return (
    <div className="bg-grain grid min-h-dvh place-items-center bg-cream px-6 text-center">
      <div>
        <LogoMark className="mx-auto size-20" />
        <p className="mt-8 font-display text-7xl font-semibold text-brand-700">404</p>
        <h1 className="mt-2 font-display text-3xl font-semibold">This plate is empty</h1>
        <p className="mt-2 text-ink-soft">The page you&apos;re looking for doesn&apos;t exist or was moved.</p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/" className="btn btn-primary">
            Go home
          </Link>
          <Link href="/menu" className="btn btn-outline">
            See the menu
          </Link>
        </div>
      </div>
    </div>
  );
}
