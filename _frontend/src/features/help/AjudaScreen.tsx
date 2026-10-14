"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  HelpCircle,
  Mail,
  RotateCcw,
  Scale,
  Sparkles,
} from "lucide-react";

import { getPublicConfig } from "@/features/auth/auth-service";

export function AjudaScreen() {
  const router = useRouter();
  const [emailSuporte, setEmailSuporte] = useState("");

  useEffect(() => {
    let ativo = true;
    getPublicConfig()
      .then((cfg) => {
        if (ativo && cfg.emailSuporte) {
          setEmailSuporte(cfg.emailSuporte);
        }
      })
      .catch(() => {});
    return () => {
      ativo = false;
    };
  }, []);

  return (
    <main className="screen help-screen">
      <header className="screen__header">
        <button
          type="button"
          className="back-button"
          onClick={() => router.back()}
          aria-label="Voltar"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <h1 style={{ fontSize: 18, fontWeight: 700 }}>Ajuda</h1>
      </header>

      <div
        className="screen__body screen--canvas"
        style={{ padding: "20px 16px 48px", display: "flex", flexDirection: "column", gap: 16 }}
      >
        {/* Como funciona */}
        <section
          className="card"
          style={{ padding: 16, display: "flex", flexDirection: "column", gap: 14 }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <HelpCircle size={18} style={{ color: "var(--primary)" }} aria-hidden="true" />
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Como funciona</h2>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <span
                style={{
                  background: "var(--primary-subtle)",
                  color: "var(--primary)",
                  borderRadius: "50%",
                  width: 24,
                  height: 24,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 12,
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                1
              </span>
              <div>
                <strong style={{ fontSize: 14 }}>1. Fotografe os ambientes</strong>
                <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "2px 0 0", lineHeight: 1.5 }}>
                  Cadastre seu imóvel e registre fotos claras de cada cômodo: sala, quartos, cozinha e banheiros.
                </p>
              </div>
            </div>

            <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <span
                style={{
                  background: "var(--primary-subtle)",
                  color: "var(--primary)",
                  borderRadius: "50%",
                  width: 24,
                  height: 24,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 12,
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                2
              </span>
              <div>
                <strong style={{ fontSize: 14 }}>2. Análise assistida por IA</strong>
                <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "2px 0 0", lineHeight: 1.5 }}>
                  A inteligência artificial examina cada foto em busca de defeitos visuais aparentes, riscos, manchas e desalinhamentos.
                </p>
              </div>
            </div>

            <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <span
                style={{
                  background: "var(--primary-subtle)",
                  color: "var(--primary)",
                  borderRadius: "50%",
                  width: 24,
                  height: 24,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 12,
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                3
              </span>
              <div>
                <strong style={{ fontSize: 14 }}>3. Revise e gere o relatório</strong>
                <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "2px 0 0", lineHeight: 1.5 }}>
                  Confirme ou ajuste as observações geradas e emita o PDF consolidado com o resumo pronto para notificar a construtora.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Dicas de foto */}
        <section
          className="card"
          style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Camera size={18} style={{ color: "var(--primary)" }} aria-hidden="true" />
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Dicas para fotografar</h2>
          </div>

          <ul style={{ paddingLeft: 18, margin: 0, display: "flex", flexDirection: "column", gap: 8, fontSize: 13, lineHeight: 1.5, color: "var(--text-secondary)" }}>
            <li>
              <strong>Luz acesa:</strong> Acenda todas as lâmpadas e abra janelas para evitar sombras e garantir nitidez.
            </li>
            <li>
              <strong>Foto ampla e detalhes:</strong> Comece com uma tomada geral do cômodo e, em seguida, registre fotos aproximadas dos pontos que chamaram atenção.
            </li>
            <li>
              <strong>Um passo de distância:</strong> Fique a cerca de 1 metro do elemento fotografado para enquadrar sem distorcer as bordas.
            </li>
          </ul>
        </section>

        {/* Limites da IA */}
        <section
          className="card"
          style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Sparkles size={18} style={{ color: "var(--primary)" }} aria-hidden="true" />
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>O que a IA faz e o que não faz</h2>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 13, lineHeight: 1.5, color: "var(--text-secondary)" }}>
            <p style={{ margin: 0 }}>
              <strong>O que a IA faz:</strong> analisa padrões visuais nas fotos enviadas e aponta <strong>indícios visuais</strong> para você checar durante a vistoria.
            </p>
            <p style={{ margin: 0 }}>
              <strong>O que a IA não faz:</strong> ela <strong>não é laudo</strong> pericial de engenharia nem substitui vistoria técnica profissional. Problemas elétricos, hidráulicos ou estruturais não aparentes na foto exigem teste presencial.
            </p>
          </div>
        </section>

        {/* Prazos para reclamar */}
        <section
          className="card"
          style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Scale size={18} style={{ color: "var(--primary)" }} aria-hidden="true" />
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Prazos para reclamar</h2>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 13, lineHeight: 1.5, color: "var(--text-secondary)" }}>
            <p style={{ margin: 0 }}>
              <strong>Defeitos aparentes:</strong> conforme o Código de Defesa do Consumidor (art. 26), você tem até <strong>90 dias</strong> a partir da entrega para notificar a construtora.
            </p>
            <p style={{ margin: 0 }}>
              <strong>Defeitos ocultos:</strong> o prazo de 90 dias conta a partir do momento em que o vício se manifestar.
            </p>
            <p style={{ margin: 0 }}>
              <strong>Solidez e segurança da obra:</strong> a construtora responde legalmente por até 5 anos (Código Civil, art. 618).
            </p>
          </div>
        </section>

        {/* Rever introdução */}
        <section
          className="card"
          style={{ padding: 16, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}
        >
          <div style={{ flex: "1 1 180px", minWidth: 0 }}>
            <strong style={{ fontSize: 14 }}>Quer rever o tutorial inicial?</strong>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "2px 0 0" }}>
              Veja as telas de boas-vindas e introdução ao aplicativo.
            </p>
          </div>
          <button
            type="button"
            className="button button--secondary"
            style={{ padding: "8px 12px", fontSize: 13, flexShrink: 0 }}
            onClick={() => router.push("/onboarding")}
          >
            <RotateCcw size={14} style={{ marginRight: 6 }} aria-hidden="true" />
            Rever a introdução
          </button>
        </section>

        {/* Fale conosco */}
        {emailSuporte ? (
          <section
            className="card"
            style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Mail size={18} style={{ color: "var(--primary)" }} aria-hidden="true" />
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Fale conosco</h2>
            </div>
            <p style={{ fontSize: 13, lineHeight: 1.5, color: "var(--text-secondary)", margin: 0 }}>
              Dúvidas ou problemas técnicos? Envie uma mensagem para nossa equipe de suporte:
            </p>
            <a
              href={`mailto:${emailSuporte}`}
              style={{
                color: "var(--primary)",
                fontWeight: 600,
                fontSize: 14,
                textDecoration: "underline",
              }}
            >
              {emailSuporte}
            </a>
          </section>
        ) : null}
      </div>
    </main>
  );
}
