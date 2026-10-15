# Design — Melhoria final: chat, IA, checklist e PDF

Resolve os achados E1–E13 da `spec.md`. Princípio-guia: **o modelo observa, a
aplicação conversa e decide** (AD-014). O que torna o chat "orgânico" não é deixar o
modelo falar solto, e sim a aplicação ter **muito mais conhecimento do ofício**
(playbook) e **memória do contexto** do que hoje (2 perguntas e rodízio por índice).

## 1. Decisões

| ID | Decisão | Por quê / alternativa descartada |
|---|---|---|
| DL-01 | **Medir antes de mexer**: golden set + baseline + gate antes de qualquer mudança de prompt ou de playbook | Sem número, "melhorou" é opinião. Alternativa: confiar em revisão de texto — descartada (E1) |
| DL-02 | **Contrato visual único** gerado de uma fonte (`ContratoVisual`), consumido por Gemini e OCI. Lista fechada de `elementCode`/`defectCode` injetada a partir dos enums | Elimina o desvio v7×v2 (E2) e reduz inferência por texto (E7) |
| DL-03 | **Temperatura ≤ 0,2** nos dois provedores, configurável por propriedade; teste de contrato do payload | Reprodutibilidade (E3) |
| DL-04 | **Playbook de verificação** versionado em JSON no backend, servido por `GET /api/catalogo/verificacao` e usado também pelo PDF | Uma fonte para chat, checklist e PDF; corrigível sem recompilar o front; determinístico (respeita AD-014) |
| DL-05 | O front passa a usar `apontamento.defeito`/`elemento` da API; **remove** as listas de termos duplicadas (E6) | DRY; o backend já consolidou |
| DL-06 | **Fala por variantes com semente determinística** (`vistoriaId`, `fotoId`) em vez de rodízio por índice; um *gerador de falas* único com regra "nunca repetir a bolha anterior" | Naturalidade sem aleatoriedade que quebre teste (E9) |
| DL-07 | **Catálogo de inspeção no backend** (fonte única) com 2 tipos de item: `VISUAL` e `CONFERENCIA` (ação física) | Remove duplicação (E10) e abre o checklist "real" |
| DL-08 | **Cobertura em 3 níveis**: `VISTO` (aparece em foto geral) < `DE_PERTO` (foto de detalhe suficiente) < `TESTADO` (conferência marcada) | "Coberto" deixa de significar "a IA disse que aparece" (E11) |
| DL-09 | Conferência com problema vira apontamento `origem=MANUAL`, rotulado **"declarado pelo cliente"** em tela e PDF | Honestidade da fonte; reaproveita verificação/consolidação |
| DL-10 | **Qualidade por decisão do usuário**: log estruturado de `(defectCode, elementCode, provider, promptVersion, decisao)` + SQL read-only agregado | Sinal barato de falso positivo (E13). Sem actuator/micrometer no projeto → YAGNI |
| DL-11 | **Texto do provedor no chat: NÃO nesta fase** (D1 aberta, ver §6). Parar de **pedir** `reply/guidance/verificationQuestion/answerOptions` no OCI | Evita pagar token por texto descartado (E4) sem reabrir AD-014 |
| DL-12 | PDF: "pedido" vem do **playbook** (ação+elemento+local), a frase da IA fica como "Observação" | Pedido acionável e consistente (E12) |
| DL-13 | Textos do playbook **não escolhem artigo** para o nome do ambiente: usam "no/do ambiente {ambiente}" | Nomes são livres ("Quarto do Pedro", "Edícula"); gênero errado ("da Quarto") foi achado ao testar o PDF |
| DL-14 | O catálogo é buscado **uma vez** e tem *fallback* local (perguntas antigas de umidade/fissura) | Sem rede ou sem código de defeito o chat não pode ficar sem pergunta |

## 2. Arquitetura do motor de conversa

```
foto → provedor (JSON estruturado, códigos fechados)
        │  achados {defectCode, elementCode, box, confiança, gravidade}
        ▼
ConsolidadorAchados (já existe) → Apontamento {defeito, elemento, ambiente…}
        │
        ├─► Playbook.resolver(defeito, elemento)  ──►  {pergunta, comoConferir, opcoes[], pedido, porQueImporta}
        │
        ▼
Gerador de falas (front) = f(estado do roteiro, resultado da foto, playbook, semente)
   → 1 bolha de resposta + 1 próximo passo (nunca 2 bolhas equivalentes)
```

**Resolução do playbook** (primeira entrada que existir): `(defeito, elemento)` →
`(defeito, *)` → `(*, *)`. Garantia por teste: `(defeito, *)` existe para os 10
`TipoDefeito`, então **nunca** cai em texto genérico de verdade.

### 2.1 Formato do playbook (`resources/playbook/verificacao-v1.json`)

```json
{
  "versao": "pb-1",
  "entradas": [
    {
      "defeito": "UMIDADE_MOFO", "elemento": "PAREDES",
      "pergunta": "Encoste a mão na área marcada: está úmida ou só escurecida?",
      "comoConferir": "Passe a palma da mão: fria ou úmida indica umidade. Cheire a área e olhe o outro lado da parede.",
      "opcoes": [
        {"rotulo": "Está úmida", "decisao": "CONCORDO", "contexto": "Está úmida ao toque."},
        {"rotulo": "Só escurecida", "decisao": "CONTEXTO_ADICIONAL", "contexto": "Está escurecida, mas não úmida ao toque."},
        {"rotulo": "Não é mancha", "decisao": "CONTESTO", "contexto": "Não é uma mancha."}
      ],
      "pedido": "Solicitar à construtora a identificação da origem da umidade na parede da {ambiente} e o reparo com tratamento, antes do aceite.",
      "porQueImporta": "Umidade que volta costuma indicar infiltração; vale registrar agora, no ato do recebimento."
    }
  ]
}
```
Limites validados em teste: pergunta ≤ 140 e termina em `?`; `comoConferir` ≤ 160;
3–5 opções; rótulo ≤ 30; `pedido` contém `{ambiente}` e verbo de ação.
As opções **sempre** incluem "Outra observação" e "Não consigo avaliar agora"
(adicionadas pela aplicação, não repetidas no JSON).

### 2.2 Cobertura inicial do playbook (conteúdo a revisar por 1 pessoa do ramo)

Prioridade por frequência na entrega de chaves:
`UMIDADE_MOFO×{PAREDES,TETO_FORRO,REJUNTE_REVESTIMENTO,BOX_VEDACAO}` ·
`TRINCA_FISSURA×{PAREDES,TETO_FORRO,PISO_RODAPE}` ·
`LASCA_FURO_AMASSADO×{PORTA,BANCADA_CUBA,LOUCAS_METAIS,PISO_RODAPE}` ·
`RISCO_ARRANHAO×{JANELA_ESQUADRIA,LOUCAS_METAIS,BANCADA_CUBA}` ·
`DESALINHAMENTO_FOLGA×{PORTA,JANELA_ESQUADRIA,TOMADAS_INTERRUPTORES,REJUNTE_REVESTIMENTO}` ·
`PECA_FALTANTE_OU_QUEBRADA×{TOMADAS_INTERRUPTORES,LOUCAS_METAIS}` ·
`FALHA_ACABAMENTO×{PAREDES,TETO_FORRO}` · `MANCHA×{PAREDES,PISO_RODAPE,BANCADA_CUBA}` ·
`SUJEIRA×*` — mais **uma entrada `(defeito,*)` para cada um dos 10 tipos**.

## 3. Checklist de verdade

### 3.1 Catálogo único (backend) com dois tipos de item
`ItemInspecao{ codigo, rotulo, tipo: VISUAL|CONFERENCIA, dica, comoConferir? }`.
Exposto em `AmbienteResponse.itensInspecao` (campo **novo**; `elementosSugeridos`
permanece por compatibilidade). `CHECKLIST_POR_TIPO` (front) é removido ou vira teste
de paridade.

Conferências propostas (a validar com quem faz vistoria — não são normativas):

| Ambiente | Conferências no local (1 toque: OK · Problema · Não testei) |
|---|---|
| Banheiro | Abrir torneira e chuveiro (vazão e vazamento) · Dar descarga · Água escoa no ralo sem empoçar · Box fecha e veda · Registro funciona |
| Cozinha | Torneira e sifão sem vazamento · Ponto de gás identificado/tampado · Tomadas com energia · Exaustor/coifa (ponto) |
| Área de serviço | Torneira do tanque · Escoamento do ralo · Tomadas |
| Sala/Quarto/Escritório | Abrir e fechar janelas e portas (arrasta? trava?) · Interruptores acendem · Tomadas com energia (testador/carregador) · Ponto de TV/dados |
| Varanda | Guarda-corpo firme ao empurrar · Porta de acesso fecha · Escoamento do piso |
| Entrada | Interfone funciona · Fechadura/chaves giram · Quadro elétrico identificado |
| Garagem | Portão/controle abre e fecha · Vaga demarcada |

"Itens de entrega" (um bloco extra, opcional): leitura inicial de energia/água/gás
(com foto), chaves e controles recebidos, manuais e garantias.

### 3.2 Cobertura em 3 níveis (DL-08)
`coberturaDoElemento(codigo) = TESTADO se conferência OK | DE_PERTO se foto DETALHE
suficiente com alvo = codigo | VISTO se aparece em foto geral suficiente | PENDENTE`.
A barra mostra segmentos por nível; "ambiente completo" = nenhum item `PENDENTE` e
nenhum `VISUAL` só em `VISTO` quando houve apontamento sobre ele.

## 4. Contrato visual único e qualidade da IA

- `ContratoVisual` (classe de domínio) monta: regras anti-falso-positivo (sombra,
  textura de massa, poeira, negação "sem X"), lista fechada de códigos, regras de
  tamanho relativo (sem medidas), `elementoAlvo`, memória do cômodo; versão lógica
  `visual-v8`. OCI e Gemini só diferem no **envelope** (formato do payload).
- Saída: somente dados (sem `reply/guidance/verificationQuestion/answerOptions`),
  `elementCode`/`defectCode` **obrigatórios** (enum), `confianca` e `gravidade`
  independentes, `box_2d` apenas com certeza.
- Gemini: `responseSchema` **plano** com enums (a rejeição anterior foi por esquema
  complexo/aninhado — `correcao-schema-gemini`); validar com a chave real sob
  autorização. Plano B: manter validação no servidor + 1 nova tentativa com
  mensagem de erro de esquema.
- **Segunda opinião só para achados de peso** (`ALTA|CRITICA` ou umidade/trinca com
  `box_2d`): recorta a área (já existe recorte no PDF), reanalisa em maior resolução
  e **rebaixa confiança** se discordar. Custo limitado a poucos achados por vistoria.
- **Golden set** (`scripts/golden/`, fora do repo as fotos): ≥ 120 fotos — 40 sem
  defeito, 80 com defeitos nas categorias do playbook, incluindo "armadilhas"
  (sombra, reflexo, textura, tinta retocada, sujeira). Anotação do dono + 1 revisor.
  Métricas por `defectCode` × provider × `promptVersion`.

## 5. PDF

Estrutura nova da página 1: **Resumo** (contagem por gravidade e por ambiente, status
da verificação) → **O que pedir à construtora** (do playbook; "ação + elemento + local")
→ **Cobertura** (por ambiente: visto/de perto/testado). Por ambiente, depois dos
cartões: **Conferido sem apontamento** e **Não conferido**. Rodapé: `pb-1 · visual-v8 ·
{provider}/{modelo}`. Conferências do cliente em seção própria "Declarado pelo cliente".
Formalizados continuam imutáveis (B2).

## 6. Decisões do dono ainda abertas

| ID | Pergunta | Recomendação |
|---|---|---|
| D1 | Aceitar `guidance` do modelo no chat (revisar AD-014)? | **Não agora.** Rodar A/B com o golden set depois da Onda 2; só adotar se vencer o playbook, com validador estrito e rótulo "Dica da IA" |
| D2 | Qual é o provedor de produção e o modelo-alvo? | **Decidido pelo dono (15/10): Gemini, modelo `gemini-3.8-flash`** (igual ao padrão de `gemini.model-id`). Melhorias de prompt e golden set miram o contrato do Gemini primeiro |
| D3 | Ativar o complemento fotográfico (`APP_CAPTURA_COMPLEMENTO_ENABLED`)? | **Decidido pelo dono (15/10): ligar**, condicionado a funcionar de ponta a ponta. Validado no app (captura → detalhe → comparação → conferência → PDF com par de fotos e leitura da comparação); corrigida a tela de retorno (focada no ponto). A chave passa a ser repassada pelo deploy (padrão `false`); o dono liga criando a variável `APP_CAPTURA_COMPLEMENTO_ENABLED=true` no GitHub |
| D4 | Conferências no local entram no PDF como "declarado pelo cliente"? | Sim, separadas dos achados da IA |
| D5 | Telemetria de decisões (agregada, sem dado pessoal) | **Decidido pelo dono (15/10): não.** O dono não vai acompanhar métricas de acerto e assume como premissa que o prompt atual + `gemini-3.8-flash` produzem achados concretos e úteis. T1.4 cancelada; o kit golden (T1.1) fica disponível caso surjam queixas de achados errados |
| D6 | Assistente de dúvidas com LLM livre | **Fora do MVP**; os 3 chips do playbook cobrem 80% |
| D7 | Rodapé do PDF com provedor/modelo/prompt (T4.4)? | **Decidido pelo dono (15/10): não.** Expor a IA usada entrega informação a concorrentes. O PDF não cita provedor nem modelo; rastreabilidade de versão, se vier, fica interna (banco/log), nunca no documento do cliente |

## 7. Compatibilidade e rollback

Só **acrescenta** campos/endpoint; nada removido de contrato público. Playbook e
catálogo são dados versionados (rollback = voltar o JSON). Flags novas:
`app.conversa.playbook.enabled` (padrão `true` após a Onda 2) e
`app.checklist.conferencias.enabled` (padrão `false` até validar). Prompt
`visual-v8` sob flag por provedor para comparar com o anterior no golden set.
