# Guia final de melhorias — para encerrar o projeto (15/10/2026)

> Leia primeiro este guia (visão e decisões). Os detalhes executáveis estão em
> `features/melhoria-final-ia-checklist-pdf-2026-10-15/` (`spec.md` → `design.md` →
> `tasks.md`) e o diagnóstico de tela em `GUIA-MELHORIAS-UX-2026-10-15.md`.

## 1. Em uma página

**O app funciona.** A jornada completa (cadastro → fotos → checklist → verificação →
relatório → PDF) rodou sem quebra, e 141 testes E2E dos fluxos tocados passam.
O que separa o MVP de um produto "de confiança" não é mais fluxo: são três coisas.

1. **Ninguém mediu se a IA acerta.** Mock não prova precisão. Sem número, qualquer
   "melhoria do chat" é opinião.
2. **O chat é mais roteiro do que conversa.** Só 2 de 10 tipos de defeito têm pergunta
   própria; o resto cai numa pergunta genérica. A IA ainda é instruída (OCI) a escrever
   falas que o app **descarta**, e no Gemini (provável produção) o prompt está numa
   versão mais pobre que a do OCI.
3. **O checklist é só olhar.** Muito do que dá dor de cabeça na entrega de chaves
   (torneira pinga, descarga falha, tomada sem energia, janela que arrasta) **não
   aparece em foto**.

### Analogia para guardar

Hoje o app é um **estagiário com olhos de câmera** (a IA) acompanhado por um **guia de
bolso muito curto** (as 2 perguntas). O plano é dar ao estagiário o **caderno de um
vistoriador experiente** (o *playbook*: o que perguntar, como conferir com a mão, o
que pedir à construtora) e **cronometrar o acerto** dele com fotos conhecidas (o
*golden set*). O chat fica orgânico porque a aplicação passa a **saber mais do ofício** —
não porque a IA fala solta.

## 2. O que já foi entregue nesta etapa (Onda 0)

Correções **provadas** (cada uma com teste que falhava antes) e sem decisão pendente:

| Item | Antes → Depois | Evidência |
|---|---|---|
| Artigo no chat | "Vamos fotografar **o varanda**" → "a varanda"; nome desconhecido → fala neutra ("Vamos fotografar: Espaço gourmet.") | `conversa-textos.test.ts` (35 testes) |
| Inferência de elemento | `"importante verificar"` virava **PORTA**; `"arquiteto"` virava **TETO** | `ElementoInspecaoTest` (25), `TipoDefeitoTest` (14, novo) |
| Inferência de defeito | `"não há trinca visível"` virava **TRINCA**; `"sem risco aparente"` virava **RISCO** (mantido: `"tomada sem espelho"` = peça faltando) | idem |
| Determinismo do Gemini | sem temperatura → `0,1` (limite 0–0,2), nas duas chamadas; `GEMINI_TEMPERATURE` configurável | `GeminiIntegrationServiceTest`, `GeminiComparacaoTest`, `GeminiConfigurationTest` |
| Acessibilidade | 5 ocorrências `serious` do axe → **0** em 10 rotas × 2 viewports | varredura axe no app rodando |
| Identidade | 404 de favicon em toda página → ícone SVG, `manifest` ("Adicionar à tela inicial") e `theme-color` | `manifest.test.ts`, build com `/icon.svg` e `/manifest.webmanifest` |

Detalhes e comandos em `features/melhoria-final-ia-checklist-pdf-2026-10-15/validation.md`.

## 3. Como o chat vai ficar orgânico (e por que assim)

**Regra de ouro mantida (AD-014):** o modelo *observa*; a aplicação *conversa e decide*.
Deixar a IA falar livre foi o que gerou incoerências antes (certeza inventada, instrução
errada). Então "orgânico" vem de quatro coisas determinísticas e testáveis:

1. **Playbook por defeito × elemento** (Onda 2): para cada ponto, a pergunta certa
   ("Encoste a mão: está úmida ou só escurecida?"), **como conferir** (ação física),
   opções específicas e o **pedido à construtora** pronto. Cobre os 10 tipos de defeito
   — nunca mais "Confira no local o ponto marcado".
2. **Falas com variantes e memória** (Onda 2): sem rodízio por índice, sem duas bolhas
   iguais seguidas, **um** próximo passo por vez, artigo correto.
3. **Chips de dúvida** (Onda 2): "Isso é grave?", "Como confiro?", "O que pedir à
   construtora?" — respondidos do playbook, **sem chamar a IA**: dá sensação de
   assistente sem o risco de resposta livre.
4. **Menos atrito físico** (Onda 5): ditado por voz em "Outra observação", fila de
   upload offline (obra tem sinal ruim), rolagem que mostra o início da resposta.

**Resultado assertivo na IA** (Ondas 1): um só contrato visual para Gemini e OCI com
**lista fechada de códigos**, temperatura baixa, regras anti-falso-positivo
(sombra, textura de massa, poeira, negação), e **segunda leitura** só para achados
graves. E o sinal mais barato de acerto — quando o usuário **contesta** um ponto —
passa a ser registrado por tipo de defeito/prompt/provedor.

## 4. Checklist e PDF "de verdade"

- **Checklist com conferências no local** (Onda 3): itens de 1 toque (OK · Problema ·
  Não testei) para o que a foto não vê. Um *Problema* vira apontamento **declarado pelo
  cliente**. Cobertura em 3 níveis: **visto → de perto → testado**.
- **PDF** (Onda 4): resumo por gravidade/ambiente na 1ª página; pedido à construtora
  com **ação + elemento + local**; seções **"Conferido sem apontamento"** e **"Não
  conferido"** (silêncio nunca pode parecer "está tudo certo"); rodapé com versão do
  playbook/prompt/provedor. PDFs já formalizados **não mudam**.

## 5. Roteiro (ordem importa)

| Onda | Entrega | Esforço* | Depende de | Valor |
|---|---|---|---|---|
| **0** | Correções provadas + a11y + ícone | ✅ feito | — | confiança imediata |
| **1** | Golden set, contrato visual único, qualidade por decisão | M (+ coleta humana de fotos) | — | **destrava tudo**: mede |
| **2** | Playbook, falas sem repetição, chips de dúvida | M | 1 (baseline) | chat orgânico |
| **3** | Catálogo único, conferências, cobertura 3 níveis | M/L (1 migration H2+Oracle) | 2 | checklist real |
| **4** | PDF com resumo, pedidos do playbook, "não conferido" | S/M | 2, 3 | documento acionável |
| **5** | UX do guia (rodapé do relatório, verificação, glossário) + offline + voz | M | 2 (copy) | fluidez no celular |
| **6** | Gate canônico, homologação, flags, `validation.md` | S/M | todas | **encerramento** |

\* S ≤ 1 dia · M ≈ 3–5 dias · L ≥ 1 semana — estimativas de um desenvolvedor, a ajustar.
**Por que medir antes (Onda 1 antes da 2):** mudar prompt ou playbook sem baseline é
andar de olhos vendados; com baseline, cada PR responde "melhorou ou piorou?" com número.

## 6. Decisões que só o dono pode tomar

| ID | Pergunta | Minha recomendação | Por quê |
|---|---|---|---|
| D1 | Aceitar texto de conversa do modelo (revisar AD-014)? | **Não agora** | O playbook entrega o ganho sem o risco; reavaliar com A/B no golden set |
| D2 | Qual provedor/modelo em produção? | Confirmar `vars.APP_IA_PROVIDER`; decidir com o golden set | Gemini e OCI hoje têm prompts diferentes |
| D3 | Ligar o complemento fotográfico? | Só depois de medir "falsa confirmação" | Hoje está `false` por segurança |
| D4 | Conferências entram no PDF como "declarado pelo cliente"? | **Sim**, em seção separada | Honestidade da fonte |
| D5 | Registrar decisões de verificação (agregado, sem dado pessoal)? | **Sim** + atualizar a política de privacidade | É o termômetro de falso positivo |
| D6 | Assistente de dúvidas com IA livre? | **Fora do MVP** | Os 3 chips cobrem a maior parte |

## 7. Quando posso dizer "projeto encerrado"? (Definição de pronto)

1. Gate canônico verde em ambiente com Docker: `scripts/check-quality.sh` e
   `scripts/check-browser.sh` (nesta sessão rodaram só partes — ver §8).
2. Golden set executado com o provedor de produção e **números registrados**; flags
   ligadas só com D2/D3 decididos.
3. axe = 0 em todas as rotas; nenhum botão repetido com o mesmo nome acessível.
4. PDF: todas as páginas de 6 fixtures inspecionadas (padrão já usado) e formalizados
   antigos intactos (hash).
5. Homologação manual dos itens que máquina não prova: **leitor de tela, zoom 200%,
   câmera física, HEIC, rede ruim**.
6. `validation.md` com evidência real por critério; `STATE.md` com AD-017.

## 8. O que NÃO foi verificado nesta etapa (honestidade)

- Gate canônico completo e Oracle real; CI remota; provedores de IA reais (nada de
  precisão foi medido — só código e contratos).
- Falha **preexistente** neste container: `api.test.ts › devolve blob autenticado com
  Bearer` (falha também na árvore limpa; `Blob` do Node 22.22 × jsdom). Não é efeito
  das mudanças; vale conferir no CI.
- Heurística do herói do relatório validada por teste de contraste, não por axe numa
  página de relatório real.
- O playbook, o catálogo de conferências e os limites de métrica são **propostas** a
  revisar por quem faz vistoria — não são verdade normativa.

## 9. Riscos

| Risco | Mitigação |
|---|---|
| Piorar o acerto sem perceber | Onda 1 antes; gate de regressão do golden set |
| Playbook errado virar "autoridade falsa" | Texto cauteloso, revisão por 1 pessoa do ramo, versionado e visível no PDF |
| Conferências aumentarem o esforço | Opcionais, 1 toque, nunca bloqueiam finalizar |
| Fotos do golden set e privacidade | Só do dono/voluntários com consentimento; sem metadados; fora do repositório |
| Quebrar testes ao mudar rótulos | Mudar texto **e** teste no mesmo commit; sem relaxar seletor |
