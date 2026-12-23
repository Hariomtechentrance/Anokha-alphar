"use client";

import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/Toast";

type GoogleId = {
  initialize: (o: Record<string, unknown>) => void;
  renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
};
declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleId } };
  }
}

const SRC = "https://accounts.google.com/gsi/client";

function loadGis(): Promise<GoogleId> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve(window.google.accounts.id);
    let s = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
    if (!s) {
      s = document.createElement("script");
      s.src = SRC;
      s.async = true;
      document.head.appendChild(s);
    }
    s.addEventListener("load", () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject()));
    s.addEventListener("error", () => reject());
  });
}

/**
 * Google's own "Continue with Google" button (Google Identity Services). Gives us a signed ID token, which the
 * server checks. Without GOOGLE_CLIENT_ID it shows a stand-in button in development, and nothing on the live site.
 */
export function GoogleButton({
  clientId,
  onCredential,
  text = "continue_with",
}: {
  clientId: string | null;
  onCredential: (credential: string) => void;
  text?: "continue_with" | "signup_with" | "signin_with";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onCredential);
  const toast = useToast();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    cb.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!clientId) return;
    let alive = true;
    loadGis()
      .then((gis) => {
        if (!alive || !ref.current) return;
        gis.initialize({
          client_id: clientId,
          callback: (r: { credential?: string }) => r.credential && cb.current(r.credential),
          ux_mode: "popup",
          auto_select: false,
          itp_support: true,
        });
        ref.current.innerHTML = "";
        gis.renderButton(ref.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "pill",
          text,
          logo_alignment: "center",
          width: Math.min(400, Math.max(220, ref.current.offsetWidth || 320)),
        });
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [clientId, text]);

  if (!clientId) {
    if (process.env.NODE_ENV === "production") return null;
    return (
      <button
        type="button"
        className="btn btn-outline w-full border-line bg-white"
        onClick={() => toast("Google sign-in needs GOOGLE_CLIENT_ID on the server (see README → Customer login).", { kind: "info", duration: 6000 })}
      >
        <GoogleG /> {text === "signup_with" ? "Sign up with Google" : "Continue with Google"}
      </button>
    );
  }
  if (failed) return <p className="text-center text-xs text-ink-soft">Google sign-in couldn&apos;t load. Use your mobile number instead.</p>;
  return <div ref={ref} className="flex min-h-11 w-full justify-center" />;
}

export function GoogleG({ className = "size-[18px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
