import React from "react";
import { Check, Circle, Target } from "lucide-react";
import { rotuloElemento } from "./room-checklist";

export interface RoomChecklistBarProps {
  elementosSugeridos?: string[];
  elementosVisiveis?: (string | null | undefined)[];
  ambienteNome?: string;
  elementoAtivo?: string | null;
  onElementoClick?: (elementoCodigo: string) => void;
  className?: string;
}

export function RoomChecklistBar({
  elementosSugeridos,
  elementosVisiveis = [],
  ambienteNome,
  elementoAtivo,
  onElementoClick,
  className,
}: RoomChecklistBarProps) {
  if (!elementosSugeridos || elementosSugeridos.length === 0) {
    return null;
  }

  const vistos = new Set(
    elementosVisiveis
      .filter((v): v is string => Boolean(v && v.trim()))
      .map((v) => v.trim().toUpperCase())
  );

  const total = elementosSugeridos.length;
  const cobertosCount = elementosSugeridos.filter((elem) =>
    vistos.has(elem.trim().toUpperCase())
  ).length;
  const percentual = total > 0 ? Math.round((cobertosCount / total) * 100) : 0;

  return (
    <aside
      className={`room-checklist-bar ${className ?? ""}`.trim()}
      aria-label={`Checklist de cobertura de ${ambienteNome ?? "ambiente"}`}
      data-testid="room-checklist-bar"
    >
      <div className="room-checklist-bar__header">
        <div className="room-checklist-bar__title-group">
          <span className="room-checklist-bar__title">Cobertura do ambiente</span>
          <span
            className="room-checklist-bar__count"
            data-testid="checklist-progresso-contador"
          >
            {cobertosCount} de {total} cobertos
          </span>
        </div>
        <div
          className="room-checklist-bar__progress"
          role="progressbar"
          aria-valuenow={percentual}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Progresso de cobertura: ${percentual}%`}
        >
          <div
            className="room-checklist-bar__progress-fill"
            style={{ width: `${percentual}%` }}
          />
        </div>
      </div>

      <div
        className="room-checklist-bar__chips"
        role="list"
        aria-label="Itens do checklist do ambiente"
      >
        {elementosSugeridos.map((codigo) => {
          const normalizado = codigo.trim().toUpperCase();
          const coberto = vistos.has(normalizado);
          const ativo = !coberto && elementoAtivo?.trim().toUpperCase() === normalizado;
          const rotulo = rotuloElemento(codigo);

          const Component = onElementoClick ? "button" : "div";

          return (
            <Component
              key={codigo}
              {...(onElementoClick
                ? {
                    type: "button",
                    onClick: () => onElementoClick(codigo),
                    title: coberto
                      ? `${rotulo} já registrado`
                      : ativo
                      ? `Próximo alvo: fotografar ${rotulo}`
                      : `Selecionar ${rotulo} para fotografar`,
                  }
                : {})}
              role="listitem"
              className={`room-checklist-chip ${
                coberto
                  ? "room-checklist-chip--coberto"
                  : ativo
                  ? "room-checklist-chip--pendente room-checklist-chip--ativo"
                  : "room-checklist-chip--pendente"
              }`}
              data-testid={`chip-${codigo}`}
              data-coberto={coberto ? "true" : "false"}
              data-ativo={ativo ? "true" : "false"}
              aria-current={ativo ? "true" : undefined}
            >
              {coberto ? (
                <Check
                  size={14}
                  className="room-checklist-chip__icon"
                  data-testid={`check-icon-${codigo}`}
                  aria-hidden="true"
                />
              ) : ativo ? (
                <Target
                  size={14}
                  className="room-checklist-chip__icon room-checklist-chip__icon--target"
                  data-testid={`target-icon-${codigo}`}
                  aria-hidden="true"
                />
              ) : (
                <Circle
                  size={14}
                  className="room-checklist-chip__icon"
                  data-testid={`circle-icon-${codigo}`}
                  aria-hidden="true"
                />
              )}
              <span className="room-checklist-chip__label">
                {rotulo}
                {ativo ? <span className="room-checklist-chip__tag">Próximo</span> : null}
              </span>
            </Component>
          );
        })}
      </div>
    </aside>
  );
}
