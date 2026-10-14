import Link from "next/link";

import { AsyncState } from "@/components/ui/async-state";
import { classificarErroLeitura } from "./jornada-vistoria";

interface ErroLeituraProps {
  reason: unknown;
  onTentarDeNovo: () => void;
}

/** Falha de leitura com saídas consistentes: tentar de novo só quando faz sentido, sempre voltar. */
export function ErroLeitura({ reason, onTentarDeNovo }: ErroLeituraProps) {
  const info = classificarErroLeitura(reason);
  return (
    <main className="screen">
      <AsyncState
        role="alert"
        title={info.titulo}
        description={info.descricao}
        action={
          <div className="erro-leitura__acoes">
            {info.podeTentarDeNovo ? (
              <button type="button" className="button button--primary" onClick={onTentarDeNovo}>Tentar novamente</button>
            ) : null}
            {info.tipo === "sessao" ? (
              <Link className="button button--primary" href="/login">Entrar novamente</Link>
            ) : null}
            <Link className="button button--secondary" href="/">Voltar ao início</Link>
          </div>
        }
      />
    </main>
  );
}
