import { AVISO_PRAZOS, FONTES_LEGAIS, PRAZOS_GERAIS } from "./prazos";

/** Lista geral de prazos com fontes primárias; sem data calculada pelo app. */
export function PrazosGerais() {
  return (
    <div className="prazos-gerais">
      <ul>
        {PRAZOS_GERAIS.map((prazo) => (
          <li key={prazo.titulo}>
            <strong>{prazo.titulo}:</strong> {prazo.texto}
          </li>
        ))}
      </ul>
      <p className="prazos-gerais__fontes">
        Fontes:{" "}
        {FONTES_LEGAIS.map((fonte, indice) => (
          <span key={fonte.url}>
            {indice > 0 ? " · " : null}
            <a href={fonte.url} target="_blank" rel="noopener noreferrer">{fonte.nome}</a>
          </span>
        ))}
      </p>
      <p className="prazos-gerais__aviso">{AVISO_PRAZOS}</p>
    </div>
  );
}
