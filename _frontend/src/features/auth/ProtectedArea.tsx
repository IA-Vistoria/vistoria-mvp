"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

import {
  SESSION_EXPIRED_EVENT,
  getServerSession,
  getSession,
  removeSession,
  subscribeSession,
} from "@/lib/auth";

interface ProtectedAreaProps {
  children: React.ReactNode;
}

const subscribeHydration = () => () => undefined;

export function ProtectedArea({ children }: ProtectedAreaProps) {
  const { replace } = useRouter();
  const session = useSyncExternalStore(subscribeSession, getSession, getServerSession);
  const hydrated = useSyncExternalStore(subscribeHydration, () => true, () => false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (hydrated && !session && !notice) {
      replace("/login");
    }
  }, [hydrated, notice, replace, session]);

  useEffect(() => {
    function handleExpiredSession() {
      removeSession();
      setNotice("Sua sessão expirou. Entre novamente para continuar.");
      replace("/login?motivo=sessao-expirada");
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpiredSession);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpiredSession);
  }, [replace]);

  return (
    <>
      <p className={notice ? "session-notice" : "sr-only"} aria-live="assertive">
        {notice}
      </p>
      {hydrated && session ? children : null}
    </>
  );
}
