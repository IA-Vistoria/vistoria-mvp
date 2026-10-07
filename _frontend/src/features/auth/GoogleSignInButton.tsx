"use client";

import { useEffect, useRef, useState } from "react";

import { loadGoogleIdentityScript } from "./google-identity";

interface GoogleSignInButtonProps {
  clientId: string;
  text: "signup_with" | "continue_with";
  onCredential: (idToken: string) => void;
  onError: (message: string) => void;
}

/**
 * Renderiza o botão oficial "Sign in with Google" (Google Identity
 * Services) dentro do container. O botão some até o script carregar e
 * inicializar, pra não reservar espaço em branco quando o provider não
 * responde.
 */
export function GoogleSignInButton({ clientId, text, onCredential, onError }: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const onCredentialRef = useRef(onCredential);

  useEffect(() => {
    onCredentialRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    let cancelled = false;

    loadGoogleIdentityScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => onCredentialRef.current(response.credential),
        });
        window.google.accounts.id.renderButton(containerRef.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "pill",
          text,
          width: 320,
        });
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) onError("Não foi possível carregar o login do Google agora.");
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, text, onError]);

  return (
    <div
      ref={containerRef}
      style={{ display: ready ? "flex" : "none", justifyContent: "center" }}
    />
  );
}
