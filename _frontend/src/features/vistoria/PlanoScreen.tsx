"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Plus, X } from "lucide-react";

import { AsyncState } from "@/components/ui/async-state";
import { ApiError } from "@/lib/api";
import { atualizarRoteiro, buscarVistoria } from "./vistoria-service";
import type { AmbienteRoteiro, TipoAmbiente, VistoriaResponse } from "./types";

const PREP = [
  { t: "Celular carregado e com espaço", d: "São cerca de 50 fotos. Deixe pelo menos 2 GB livres." },
  { t: "Lanterna e trena", d: "Para cantos escuros e para medir o que estiver fora de esquadro." },
  { t: "Contrato e memorial descritivo", d: "Serve para comparar o acabamento entregue com o prometido." },
  { t: "Alguém para acompanhar", d: "Uma segunda pessoa abre torneiras e portas enquanto você fotografa." },
];

const QUICK_ROOMS: Array<{ tipo: TipoAmbiente; nome: string; repetivel?: boolean }> = [
  { tipo: "SALA", nome: "Sala" },
  { tipo: "COZINHA", nome: "Cozinha" },
  { tipo: "ESCRITORIO", nome: "Escritório" },
  { tipo: "QUARTO", nome: "Quarto", repetivel: true },
  { tipo: "BANHEIRO", nome: "Banheiro", repetivel: true },
  { tipo: "QUARTO", nome: "Suíte", repetivel: true },
  { tipo: "AREA_SERVICO", nome: "Área de serviço" },
  { tipo: "VARANDA", nome: "Sacada" },
  { tipo: "VARANDA", nome: "Varanda" },
  { tipo: "BANHEIRO", nome: "Lavabo" },
  { tipo: "QUARTO", nome: "Closet" },
  { tipo: "GARAGEM", nome: "Garagem" },
];

interface PlanoScreenProps {
  vistoriaId: number;
}

function toRoomPlan(vistoria: VistoriaResponse): AmbienteRoteiro[] {
  return vistoria.ambientes.map(({ id, tipo, nome }) => ({ id, tipo, nome }));
}

export function PlanoScreen({ vistoriaId }: PlanoScreenProps) {
  const router = useRouter();
  const [vistoria, setVistoria] = useState<VistoriaResponse | null>(null);
  const [ambientes, setAmbientes] = useState<AmbienteRoteiro[]>([]);
  // Roteiro como veio da API, para saber se há alteração não salva ao sair.
  const [ambientesSalvos, setAmbientesSalvos] = useState<AmbienteRoteiro[]>([]);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    buscarVistoria(vistoriaId)
      .then((result) => {
        if (!active) return;
        setVistoria(result);
        setAmbientes(toRoomPlan(result));
        setAmbientesSalvos(toRoomPlan(result));
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível carregar os ambientes.");
      });
    return () => {
      active = false;
    };
  }, [vistoriaId]);

  function voltar() {
    const alterado = JSON.stringify(ambientes) !== JSON.stringify(ambientesSalvos);
    if (alterado && !window.confirm("Descartar as alterações nos ambientes?")) return;
    router.back();
  }

  function atualizarNome(index: number, nome: string) {
    setAmbientes((current) => current.map((ambiente, currentIndex) => currentIndex === index ? { ...ambiente, nome } : ambiente));
  }

  function adicionarAmbiente(room: AmbienteRoteiro, repetivel = false) {
    if (ambientes.length >= 30) return;
    const nomes = new Set(ambientes.map((ambiente) => ambiente.nome.trim().toLocaleLowerCase()));
    let nome = room.nome.trim();
    if (nome && nomes.has(nome.toLocaleLowerCase())) {
      if (!repetivel) return;
      let numero = 2;
      while (nomes.has(`${nome} ${numero}`.toLocaleLowerCase())) numero += 1;
      nome = `${nome} ${numero}`;
    }
    setAmbientes((current) => [...current, { ...room, nome }]);
  }

  function removerAmbiente(index: number) {
    if (ambientes.length <= 1) return;
    setAmbientes((current) => current.filter((_, currentIndex) => currentIndex !== index));
  }

  async function persistirRoteiro(goToCapture: boolean) {
    if (!vistoria || saving) return;
    const roteiro = ambientes.map(({ id, tipo, nome }) => ({ id, tipo, nome: nome.trim() }));
    if (roteiro.some((ambiente) => ambiente.nome.length < 2 || ambiente.nome.length > 60)) {
      setError("Dê a cada ambiente um nome entre 2 e 60 caracteres.");
      return;
    }
    if (new Set(roteiro.map((ambiente) => ambiente.nome.toLocaleLowerCase())).size !== roteiro.length) {
      setError("Os ambientes precisam ter nomes diferentes.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const updated = await atualizarRoteiro(vistoria.id, {
        version: vistoria.version,
        tipoImovel: vistoria.tipoImovel,
        ambientes: roteiro,
      });
      setVistoria(updated);
      setAmbientes(toRoomPlan(updated));
      if (goToCapture) {
        router.push(`/imovel/${updated.id}/ambientes`);
      } else {
        setToast("Roteiro salvo. Você pode retomá-lo pela página inicial.");
        setTimeout(() => router.push("/"), 1200);
      }
    } catch (reason: unknown) {
      setError(reason instanceof ApiError ? reason.problem.detail : "Não foi possível salvar os ambientes. Tente novamente.");
      setSaving(false);
    }
  }

  if (error && !vistoria) {
    return (
      <main className="screen">
        <AsyncState role="alert" title="Não foi possível carregar os ambientes" description={error} />
      </main>
    );
  }

  if (!vistoria) {
    return (
      <main className="screen">
        <AsyncState title="Carregando" description="Montando o roteiro da sua vistoria…" />
      </main>
    );
  }

  return (
    <main className="screen plan-screen">
      <header className="screen__header plan-screen__header">
        <button className="back-button" onClick={voltar} aria-label="Voltar">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <div className="plan-screen__heading">
          <strong>Ambientes</strong>
          <span title={vistoria.endereco}>{vistoria.endereco} · passo 2 de 2</span>
        </div>
      </header>

      <div className="screen__body screen--canvas plan-screen__body">
        <div className="plan-screen__intro sr-only">
          <h1>Plano da vistoria</h1>
        </div>

        <div className="plan-screen__assistant" aria-label="Orientação para o roteiro">
          <span className="plan-screen__assistant-avatar" aria-hidden="true" />
          <p>Comecei com {ambientes.length} {ambientes.length === 1 ? "ambiente" : "ambientes"} para ajudar. Confira a lista: você pode tirar, renomear ou adicionar os cômodos do seu imóvel.</p>
        </div>

        <section className="room-editor" aria-labelledby="room-editor-title">
          <h2 id="room-editor-title" className="sr-only">Seu roteiro</h2>
          <div className="room-editor__list">
            {ambientes.map((ambiente, index) => (
              <div className={`room-editor__row${ambiente.id ? "" : " is-added"}`} key={ambiente.id ?? `${ambiente.tipo}-${index}`}>
                <span className="room-editor__dot" aria-hidden="true" />
                <div className="room-editor__name">
                  <input
                    aria-label={`Nome do ambiente ${index + 1}`}
                    placeholder="Nome do ambiente"
                    maxLength={60}
                    value={ambiente.nome}
                    onChange={(event) => atualizarNome(index, event.target.value)}
                  />
                  {!ambiente.id ? <span>Adicionado por você</span> : null}
                </div>
                <button
                  className="icon-button"
                  type="button"
                  aria-label={`Remover ${ambiente.nome}`}
                  onClick={() => removerAmbiente(index)}
                  disabled={ambientes.length <= 1}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          <button
            className="room-editor__add"
            type="button"
            onClick={() => adicionarAmbiente({ tipo: "OUTRO", nome: "" })}
            disabled={ambientes.length >= 30}
          >
            <span aria-hidden="true"><Plus size={22} /></span>
            Adicionar ambiente
          </button>
          <div className="room-editor__quick-add" aria-label="Adicionar ambiente">
            {QUICK_ROOMS.map((room) => (
              <button
                className="chip chip--outline"
                key={room.nome}
                type="button"
                aria-label={`Adicionar ${room.nome}`}
                onClick={() => adicionarAmbiente(room, room.repetivel)}
                disabled={ambientes.length >= 30 || (!room.repetivel && ambientes.some((ambiente) => ambiente.nome.toLocaleLowerCase() === room.nome.toLocaleLowerCase()))}
              >
                <Plus size={15} aria-hidden="true" />
                {room.nome}
              </button>
            ))}
          </div>
        </section>

        <p className="plan-screen__hint">O roteiro pode ter de 1 a 30 ambientes. Nomes diferentes ajudam a organizar o relatório.</p>

        <details className="plan-screen__prep">
          <summary>Leve com você</summary>
          <div className="plan-screen__prep-list">
            {PREP.map((item) => (
              <div key={item.t}>
                <strong>{item.t}</strong>
                <span>{item.d}</span>
              </div>
            ))}
          </div>
        </details>

        <div className="plan-screen__warning">
          <strong>Importante</strong>
          <p>Reúna as fotos e anotações antes de decidir sobre o termo de recebimento e, se tiver dúvida, busque avaliação adequada.</p>
        </div>
        <button className="plan-screen__save-link" onClick={() => persistirRoteiro(false)} disabled={saving}>
          Salvar e sair
        </button>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
      </div>

      <div className="screen__footer">
        <button className="button button--primary" onClick={() => persistirRoteiro(true)} disabled={saving}>
          {saving
            ? "Salvando roteiro…"
            : (vistoria?.imagens?.length ?? 0) > 0
              ? "Salvar e voltar aos ambientes"
              : `Começar vistoria com ${ambientes.length} ${ambientes.length === 1 ? "ambiente" : "ambientes"}`}
        </button>
      </div>

      {toast ? <div className="toast">{toast}</div> : null}
    </main>
  );
}
