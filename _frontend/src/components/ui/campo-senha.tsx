"use client";

import { useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

type CampoSenhaProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { id: string };

/**
 * Campo de senha com botão para mostrar o que foi digitado. O nome do botão não contém "senha" de propósito:
 * buscas por rótulo ("Senha", "Nova senha") continuam achando só o campo.
 */
export function CampoSenha(props: CampoSenhaProps) {
  const [visivel, setVisivel] = useState(false);
  return (
    <span className="campo-senha">
      <input {...props} type={visivel ? "text" : "password"} />
      <button
        type="button"
        className="campo-senha__alternar"
        aria-label={visivel ? "Ocultar o que foi digitado" : "Mostrar o que foi digitado"}
        aria-pressed={visivel}
        aria-controls={props.id}
        onClick={() => setVisivel((atual) => !atual)}
      >
        {visivel ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
      </button>
    </span>
  );
}
