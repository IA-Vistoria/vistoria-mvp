"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Shield, AlertTriangle, Mail } from "lucide-react";

import { getPublicConfig } from "@/features/auth/auth-service";

export function PoliticaPrivacidadeScreen() {
  const router = useRouter();
  const [emailSuporte, setEmailSuporte] = useState("");
  const [configCarregada, setConfigCarregada] = useState(false);

  useEffect(() => {
    let ativo = true;
    getPublicConfig()
      .then((cfg) => {
        if (ativo && cfg.emailSuporte) {
          setEmailSuporte(cfg.emailSuporte);
        }
      })
      .catch(() => {
        // Sem configuração, o contato aponta para a Ajuda em vez de sumir.
      })
      .finally(() => {
        if (ativo) setConfigCarregada(true);
      });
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
            <strong>Rascunho preliminar, não aprovado:</strong> este texto descreve o funcionamento
            atual do aplicativo e está pendente de revisão operacional e jurídica antes da
            publicação definitiva.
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
            <li><strong>Nome:</strong> para identificar a conta e o relatório;</li>
            <li><strong>E-mail:</strong> para entrar na conta e recuperar o acesso;</li>
            <li><strong>Endereço e data agendada da vistoria (opcional):</strong> para organizar suas vistorias;</li>
            <li><strong>Fotos e respostas:</strong> fotografias dos cômodos e suas respostas sobre cada apontamento.</li>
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
            Os dados são usados para conduzir a vistoria pelo aplicativo, analisar as fotos, gerar o
            relatório em PDF (um resumo dos registros, não um laudo de engenharia) e permitir que você
            gerencie suas vistorias.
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
            As fotos e o contexto da vistoria são enviados para análise a um provedor configurado pela
            operação do serviço. O aplicativo suporta <strong>Oracle Cloud Infrastructure (OCI Generative AI)</strong>,
            que é o padrão, a API do <strong>Google Gemini</strong> e um provedor compatível de modelo de visão.
            O envio serve apenas para a análise. O uso dos dados pelo provedor segue o contrato do
            serviço com ele, que ainda será detalhado nesta política após a revisão.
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
            Os dados da conta e das vistorias ficam no banco de dados do serviço; fotos e relatórios, no
            armazenamento de arquivos do servidor da aplicação. Eles permanecem guardados
            <strong> enquanto a conta existir</strong> ou até você excluí-la. Prazos de retenção de cópias de
            segurança (backups) da infraestrutura ainda não estão definidos nesta versão.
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
            Em <strong>Perfil → Excluir conta</strong>, depois de confirmar, o aplicativo remove a conta, as
            vistorias, as fotos e os relatórios do banco de dados e do armazenamento de arquivos do
            servidor. A exclusão não é feita enquanto uma análise estiver em andamento. Cópias de
            segurança da infraestrutura podem seguir prazos próprios, ainda não definidos.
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
        ) : configCarregada ? (
          <section className="card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>6. Contato e privacidade</h2>
            <p style={{ fontSize: 14, lineHeight: 1.6, color: "var(--text-secondary)", margin: 0 }}>
              O canal de contato não está disponível agora. Consulte a <Link href="/ajuda">página de Ajuda</Link>.
            </p>
          </section>
        ) : null}
      </div>
    </main>
  );
}
