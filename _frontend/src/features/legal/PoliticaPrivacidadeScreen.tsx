"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Shield, AlertTriangle, Mail } from "lucide-react";

import { getPublicConfig } from "@/features/auth/auth-service";

export function PoliticaPrivacidadeScreen() {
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
    <main className="screen privacy-screen">
      <header className="screen__header">
        <button
          type="button"
          className="back-button"
          onClick={() => router.back()}
          aria-label="Voltar"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <h1 style={{ fontSize: 18, fontWeight: 700 }}>Política de Privacidade</h1>
      </header>

      <div
        className="screen__body screen--canvas"
        style={{ padding: "20px 16px 48px", display: "flex", flexDirection: "column", gap: 16 }}
      >
        <div
          role="note"
          style={{
            padding: "12px 14px",
            background: "rgba(234, 179, 8, 0.1)",
            border: "1px solid rgba(234, 179, 8, 0.3)",
            borderRadius: 8,
            display: "flex",
            alignItems: "flex-start",
            gap: 10,
            fontSize: 13,
            lineHeight: 1.5,
            color: "#854d0e",
          }}
        >
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div>
            <strong>Rascunho preliminar:</strong> este documento é um modelo informativo inicial e
            deve ser revisado por profissional com formação jurídica antes da publicação formal
            definitiva.
          </div>
        </div>

        <section
          className="card"
          style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Shield size={18} style={{ color: "var(--primary)" }} aria-hidden="true" />
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
              1. Dados coletados
            </h2>
          </div>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: "var(--text-secondary)", margin: 0 }}>
            Para a prestação do serviço de vistoria predial e emissão de relatórios, coletamos os seguintes
            dados:
          </p>
          <ul
            style={{
              fontSize: 14,
              lineHeight: 1.6,
              color: "var(--text-secondary)",
              paddingLeft: 20,
              margin: 0,
            }}
          >
            <li><strong>Nome completo:</strong> para identificação do titular da conta e do laudo;</li>
            <li><strong>E-mail:</strong> para autenticação, recuperação de acesso e notificações de conta;</li>
            <li><strong>Endereço informado:</strong> localização do imóvel objeto da vistoria;</li>
            <li><strong>Fotos capturadas:</strong> fotografias dos cômodos e elementos para análise e montagem do relatório.</li>
          </ul>
        </section>

        <section
          className="card"
          style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}
        >
          <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
            2. Finalidade do tratamento
          </h2>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: "var(--text-secondary)", margin: 0 }}>
            Os dados coletados são tratados estritamente para viabilizar o fluxo de inspeção, permitir a
            organização dos cômodos, subsidiar a geração do relatório técnico em PDF e possibilitar a
            gestão das vistorias pelo usuário.
          </p>
        </section>

        <section
          className="card"
          style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}
        >
          <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
            3. Inteligência Artificial de terceiros
          </h2>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: "var(--text-secondary)", margin: 0 }}>
            As imagens enviadas para análise são processadas por serviços de nuvem de terceiros,
            especificamente através da <strong>Oracle Cloud Infrastructure (OCI Generative AI)</strong> utilizando
            o modelo <strong>Google Gemini</strong>. Esse processamento ocorre exclusivamente para identificar
            elementos, apontamentos visuais e orientações na vistoria, não sendo utilizado para treinamento público.
          </p>
        </section>

        <section
          className="card"
          style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}
        >
          <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
            4. Armazenamento e retenção
          </h2>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: "var(--text-secondary)", margin: 0 }}>
            Seus dados e arquivos são armazenados com controles rígidos de segurança e criptografia. Os dados
            permanecem guardados <strong>enquanto a conta existir</strong> ou até que você decida excluí-la.
          </p>
        </section>

        <section
          className="card"
          style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}
        >
          <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
            5. Exclusão de conta e de dados
          </h2>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: "var(--text-secondary)", margin: 0 }}>
            Você possui autonomia para revogar seus dados a qualquer momento. No menu <strong>Perfil → Excluir conta</strong>,
            é possível apagar permanentemente todo o seu histórico, vistorias, fotografias e relatórios do
            servidor e dos repositórios de arquivos de forma imediata e definitiva.
          </p>
        </section>

        {emailSuporte ? (
          <section
            className="card"
            style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Mail size={18} style={{ color: "var(--primary)" }} aria-hidden="true" />
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
                6. Contato e privacidade
              </h2>
            </div>
            <p style={{ fontSize: 14, lineHeight: 1.6, color: "var(--text-secondary)", margin: 0 }}>
              Em caso de dúvidas sobre este documento ou sobre o tratamento dos seus dados, entre em contato:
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
