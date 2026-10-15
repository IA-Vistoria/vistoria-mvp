"use client";

import { useMemo, useState } from "react";
import { CalendarDays, Clock3 } from "lucide-react";

import { diasParaAgendar, resumoDoHorarioDaVistoria } from "@/lib/date-time";

const HORARIOS = {
  Manhã: ["08:00", "09:00", "10:00", "11:00"],
  Tarde: ["13:00", "14:00", "15:00", "16:00", "17:00"],
} as const;
const HORARIO_PADRAO = "09:00";
const SEMANA_EXTENSO = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MESES_EXTENSO = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

function nomeAcessivel(data: string): string {
  const [a, m, d] = data.split("-").map(Number);
  const semana = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return `${SEMANA_EXTENSO[semana]}, ${d} de ${MESES_EXTENSO[m - 1]}`;
}

interface AgendaVistoriaProps {
  /** Id do campo nativo de "outra data e hora" (mantém o rótulo acessível de sempre). */
  idCampo: string;
  /** "YYYY-MM-DDTHH:mm" no horário de São Paulo, ou "" sem data. */
  valor: string;
  onChange: (valor: string) => void;
  agora?: Date;
}

/**
 * Agendamento em faixa de dias + horários (padrão de calendário semanal de apps de vistoria),
 * com resumo em português. O campo nativo segue disponível para qualquer outra data e hora.
 */
export function AgendaVistoria({ idCampo, valor, onChange, agora }: AgendaVistoriaProps) {
  const [referencia] = useState(() => agora ?? new Date());
  const dias = useMemo(() => diasParaAgendar(referencia, 14), [referencia]);
  const [diaEscolhido, horaEscolhida] = valor ? valor.split("T") : ["", ""];
  const hoje = dias[0]?.data;
  const agoraEmSaoPaulo = useMemo(() => {
    const p = new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).format(referencia);
    return p;
  }, [referencia]);
  const foraDaGrade = Boolean(valor) && (
    !dias.some((d) => d.data === diaEscolhido)
    || !Object.values(HORARIOS).some((lista) => (lista as readonly string[]).includes(horaEscolhida))
  );
  const [outraAberta, setOutraAberta] = useState(foraDaGrade);

  function horarioPassou(hora: string): boolean {
    return diaEscolhido === hoje && hora <= agoraEmSaoPaulo;
  }

  // Hoje, só vale o que ainda não passou; "09:00" como padrão só serve a dias futuros.
  const horariosDeHoje = Object.values(HORARIOS).flat().filter((hora) => hora > agoraEmSaoPaulo);
  const hojeSemHorario = horariosDeHoje.length === 0;

  function escolherDia(data: string) {
    if (data !== hoje) {
      onChange(`${data}T${horaEscolhida || HORARIO_PADRAO}`);
      return;
    }
    if (hojeSemHorario) return;
    const hora = (horariosDeHoje as string[]).includes(horaEscolhida) ? horaEscolhida : horariosDeHoje[0];
    onChange(`${data}T${hora}`);
  }

  function escolherHora(hora: string) {
    onChange(`${diaEscolhido || dias[1]?.data || hoje}T${hora}`);
  }

  return (
    <fieldset className="agenda">
      <legend className="agenda__titulo">Quando será a vistoria?</legend>

      <div className="agenda__cabecalho">
        <p className="agenda__resumo" aria-live="polite">
          {valor ? (
            <>
              <CalendarDays size={16} aria-hidden="true" />
              <span>{resumoDoHorarioDaVistoria(valor)}</span>
            </>
          ) : (
            <span className="agenda__resumo--vazio">Sem data marcada. Você pode agendar depois.</span>
          )}
        </p>
        <button type="button" className="agenda__sem-data" aria-pressed={!valor} onClick={() => onChange("")}>
          Sem data por enquanto
        </button>
      </div>

      <div className="agenda__dias" role="group" aria-label="Dia da vistoria">
        {dias.map((dia) => (
          <button
            key={dia.data}
            type="button"
            className="agenda__dia"
            aria-pressed={dia.data === diaEscolhido}
            aria-label={nomeAcessivel(dia.data)}
            disabled={dia.data === hoje && hojeSemHorario}
            onClick={() => escolherDia(dia.data)}
          >
            <span className="agenda__dia-semana">{dia.rotulo}</span>
            <span className="agenda__dia-numero">{dia.dia}</span>
            <span className="agenda__dia-mes">{dia.mes}</span>
          </button>
        ))}
      </div>
      {hojeSemHorario && <p className="agenda__aviso">Hoje não há mais horários. Escolha outro dia.</p>}

      {Object.entries(HORARIOS).map(([periodo, horarios]) => (
        <div key={periodo} className="agenda__periodo">
          <span className="agenda__periodo-nome"><Clock3 size={13} aria-hidden="true" /> {periodo}</span>
          <div className="agenda__horarios" role="group" aria-label={`Horários da ${periodo.toLowerCase()}`}>
            {horarios.map((hora) => (
              <button
                key={hora}
                type="button"
                className="agenda__horario"
                aria-pressed={hora === horaEscolhida && dias.some((d) => d.data === diaEscolhido)}
                disabled={horarioPassou(hora)}
                onClick={() => escolherHora(hora)}
              >
                {hora}
              </button>
            ))}
          </div>
        </div>
      ))}

      <details className="agenda__outra" open={outraAberta} onToggle={(evento) => setOutraAberta(evento.currentTarget.open)}>
        <summary>Outra data e hora</summary>
        <div className="field">
          <label htmlFor={idCampo}>Data e hora agendadas para a vistoria (opcional)</label>
          <input id={idCampo} type="datetime-local" value={valor} onChange={(evento) => onChange(evento.target.value)} />
        </div>
      </details>
    </fieldset>
  );
}
