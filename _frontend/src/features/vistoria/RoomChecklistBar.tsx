import { Check, Circle, CircleOff, LoaderCircle, Target } from "lucide-react";
import { dicaEnquadramento } from "./roteiro-captura";
import type { EstadoElemento, ItemRoteiro } from "./roteiro-captura";

export interface RoomChecklistBarProps {
  itens: readonly ItemRoteiro[];
  ambienteNome?: string;
  elementoAtivo?: string | null;
  onElementoClick?: (elementoCodigo: string) => void;
  onDispensarElemento?: (elementoCodigo: string) => void;
  compact?: boolean;
  mostrarDica?: boolean;
  onOpenChecklist?: (acionador: HTMLButtonElement) => void;
  className?: string;
}

const ROTULO_ESTADO: Record<EstadoElemento, string> = {
  coberto: "Coberto",
  dispensado: "Dispensado",
  em_analise: "Em análise",
  pendente: "Pendente",
};

function iconeDoEstado(estado: EstadoElemento, ativo: boolean) {
  if (estado === "coberto") return <Check size={16} aria-hidden="true" />;
  if (estado === "dispensado") return <CircleOff size={16} aria-hidden="true" />;
  if (estado === "em_analise") return <LoaderCircle size={16} aria-hidden="true" />;
  if (ativo) return <Target size={16} aria-hidden="true" />;
  return <Circle size={16} aria-hidden="true" />;
}

export function RoomChecklistBar({
  itens,
  ambienteNome,
  elementoAtivo,
  onElementoClick,
  onDispensarElemento,
  compact = false,
  mostrarDica = true,
  onOpenChecklist,
  className,
}: RoomChecklistBarProps) {
  if (itens.length === 0) return null;

  const alvoNormalizado = elementoAtivo?.trim().toUpperCase();
  const itemAtivo = itens.find((item) => item.codigo === alvoNormalizado && item.estado === "pendente");
  const itemComDica = itemAtivo ?? itens.find((item) => item.estado === "pendente");
  const cobertos = itens.filter((item) => item.estado === "coberto").length;
  const dispensados = itens.filter((item) => item.estado === "dispensado").length;
  const percentual = Math.round((cobertos / itens.length) * 100);
  const contador = `${cobertos} de ${itens.length} cobertos${dispensados ? ` · ${dispensados} dispensado${dispensados === 1 ? "" : "s"}` : ""}`;

  return (
    <aside
      className={`room-checklist-bar ${compact ? "room-checklist-bar--compact" : ""} ${className ?? ""}`.trim()}
      aria-label={`Checklist de cobertura de ${ambienteNome ?? "ambiente"}`}
      data-testid="room-checklist-bar"
    >
      <div className="room-checklist-bar__summary">
      <div className="room-checklist-bar__header">
        <div className="room-checklist-bar__title-group">
          <span className="room-checklist-bar__title">Cobertura do ambiente</span>
          <span className="room-checklist-bar__count" data-testid="checklist-progresso-contador">
            {contador}
          </span>
        </div>
        <div
          className="room-checklist-bar__progress"
          role="progressbar"
          aria-valuenow={cobertos}
          aria-valuemin={0}
          aria-valuemax={itens.length}
          aria-valuetext={contador}
          aria-label="Cobertura do ambiente"
        >
          <div className="room-checklist-bar__progress-fill" style={{ width: `${percentual}%` }} />
        </div>
      </div>
      {compact ? (
        <button type="button" className="room-checklist-bar__open" aria-haspopup="dialog"
          onClick={(event) => onOpenChecklist?.(event.currentTarget)}>
          Ver checklist
        </button>
      ) : null}
      </div>
      {compact && itemAtivo ? <p className="room-checklist-bar__target">Próximo: {itemAtivo.rotulo}</p> : null}

      {!compact ? <div className="room-checklist-bar__chips" role="list" aria-label="Itens do checklist do ambiente">
        {itens.map((item) => {
          const ativo = item.estado === "pendente" && item.codigo === alvoNormalizado;
          const selecionavel = Boolean(onElementoClick) && (item.estado === "pendente" || item.estado === "dispensado");
          const classNameChip = [
            "room-checklist-chip",
            `room-checklist-chip--${item.estado.replace("_", "-")}`,
            ativo ? "room-checklist-chip--ativo" : "",
          ].filter(Boolean).join(" ");
          const textoAcao = item.estado === "dispensado"
            ? `Fotografar ${item.rotulo} mesmo dispensado`
            : `Selecionar ${item.rotulo} para fotografar`;

          const conteudo = (
            <>
              <span className="room-checklist-chip__icon">{iconeDoEstado(item.estado, ativo)}</span>
              <span className="room-checklist-chip__label">{item.rotulo}</span>
              <span className="room-checklist-chip__state">{ROTULO_ESTADO[item.estado]}</span>
              {ativo ? <span className="room-checklist-chip__tag">Próximo</span> : null}
            </>
          );

          return (
            <div className="room-checklist-bar__item" role="listitem" key={item.codigo}>
              {selecionavel ? (
                <button
                  type="button"
                  className={classNameChip}
                  data-testid={`chip-${item.codigo}`}
                  data-estado={item.estado}
                  data-coberto={item.estado === "coberto" ? "true" : "false"}
                  data-ativo={ativo ? "true" : "false"}
                  aria-current={ativo ? "true" : undefined}
                  aria-label={`${textoAcao}; estado ${ROTULO_ESTADO[item.estado].toLowerCase()}`}
                  onClick={() => onElementoClick?.(item.codigo)}
                >
                  {conteudo}
                </button>
              ) : (
                <div
                  className={classNameChip}
                  data-testid={`chip-${item.codigo}`}
                  data-estado={item.estado}
                  data-coberto={item.estado === "coberto" ? "true" : "false"}
                  data-ativo={ativo ? "true" : "false"}
                >
                  {conteudo}
                </div>
              )}
              {item.estado === "pendente" && onDispensarElemento ? (
                <button
                  type="button"
                  className="room-checklist-chip__dismiss"
                  aria-label={`Marcar ${item.rotulo} como não tem aqui`}
                  onClick={() => onDispensarElemento(item.codigo)}
                >
                  Não tem aqui
                </button>
              ) : null}
            </div>
          );
        })}
      </div> : null}

      {!compact && mostrarDica && itemComDica ? (
        <p className="room-checklist-bar__hint" data-testid="checklist-dica">
          <strong>Dica para fotografar {itemComDica.rotulo}:</strong> {dicaEnquadramento(itemComDica.codigo)}
        </p>
      ) : null}
    </aside>
  );
}
