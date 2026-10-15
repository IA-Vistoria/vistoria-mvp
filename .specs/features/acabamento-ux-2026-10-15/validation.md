# Validação — Acabamento de UX pós-deploy (15/10/2026)

Base `main` `9ce5ea7`. Stack local: jar do checkout atual (IA simulada) + `next start`, Chromium (desktop e
Pixel 5). Não foi usada a stack Docker do `check-browser.sh`; cada gate foi rodado em separado (abaixo).

## Critérios de aceite

| AC | Estado | Evidência |
|---|---|---|
| AC-1 Hoje grava o primeiro horário disponível e mantém horário futuro | ✅ | `AgendaVistoria.test.tsx`: 3 dos 5 testes novos **falharam** antes (gravava `09:00` em vez de `17:00`/`16:00`) e passam; E2E com relógio às 16:30 confere o `dataVistoria` enviado (`2026-10-15T20:00:00.000Z`) |
| AC-2 Sem horário restante, Hoje desabilitado, instrução e nada gravado | ✅ | teste unitário (botão ativo antes) + E2E às 21:00 + `agenda-noite-depois.png` |
| AC-3 Dias futuros seguem com 09:00 | ✅ | teste preexistente "escolher o dia sem horário marca 09:00" segue verde; E2E 21:00 → sexta marca 09:00 |
| AC-4 Cabeçalho do PDF concorda em número | ✅ | `RelatorioPdfCabecalhoTest` falhou antes (PDF real: `Apartamento · 1 ambientes · 1 fotos · 1 apontamentos`); `DownloadRelatorioIntegrationTest` mostra `2 ambientes · 1 foto · 1 apontamento` no PDF baixado |
| AC-5 Selo "Relatório parcial" com motivos | ✅ | 5 testes falharam antes (selo ausente) e passam: lacuna, não avaliado, esclarecimento sem conclusão, ponto dispensado, ambiente sem apontamento com fotos insuficientes; `pdf-parcial-depois.png` (PDF real renderizado) |
| AC-6 Completo e itens inexistentes não ativam o selo | ✅ | 4 testes de proteção (completo, esclarecimento concluído, item inexistente, ambiente **com** apontamento e fotos insuficientes) |
| AC-7 Sem regressão; PDF real conferido | ✅ | gates abaixo; renderização A4 do PDF parcial |
| UX-01 cabeçalho e seção de Ambientes em 320/360/390 px | ✅ | E2E falhou antes (`scrollWidth` 395 > 320/360/390; título e link com 0 px de folga; link com 20 px de altura); passa com 44 px de alvo, etapa em uma linha, ordem de teclado e menu dentro da tela; `ambientes-320-depois.png`, `ambientes-320-secao-depois.png`, `*-390-*` |
| UX-02 textos ≥ 12 px | ✅ | E2E falhou antes (etapa 10 px, selo 11,5, aviso de prazos 11, agenda 11–11,5); passa |
| UX-03 agenda alcançável por teclado | ✅ sem mudança de código | E2E em 320×568 e 320×640: último horário focado e não coberto. Não reproduziu falha |

## Gates (saída lida)

| Comando | Resultado |
|---|---|
| `env -u JWT_SECRET ./mvnw -o verify` (backend) | **BUILD SUCCESS**, 1078 testes, 0 falhas, 1 pulado (o de sempre) |
| `npm run lint`; `npx next typegen && npx tsc --noEmit` | exit 0 / exit 0 |
| `npm test` nas bases `/api` e `http://localhost:8080/api` | 742/743 em cada; só falha a preexistente `api.test.ts › Blob` (Node 22 × jsdom) |
| `npm run build` | compilou (com `E2E_PROXY_API_TARGET` para a stack local) |
| Playwright, todas as specs menos 3 especiais, chromium + mobile | **249 passaram, 1 pulado** (pulo por desenho: medida só do perfil móvel), 0 falhas; inclui as 28 execuções novas de `acabamento-ux.spec.ts` |
| `relatorio-falha.spec.ts` (backend com `APP_IA_MOCK_FAIL_ALL=true`) | 2 passaram |
| `password-recovery.spec.ts` (caixa de e-mail em arquivo) | 8 passaram |
| `auth-google.spec.ts` (jar com o dublê do Google, compilado antes desta rodada) | 6 passaram — exercita o frontend atual; o backend dessa spec não tem as mudanças de PDF |
| `python3 -m unittest discover -s _infra/tests` (Docker ativo) | 84 testes, OK |
| axe-core (WCAG 2 A/AA + boas práticas), Início, Ambientes, Novo imóvel (inclusive "Hoje sem horário"), Ajuda e Perfil × 320/390/1280 px | **0 violações** (depois da correção abaixo) |

## Achados durante a validação

- **Backend, 1ª rodada do verify: 2 falhas.** `DownloadRelatorioIntegrationTest` também afirmava `"1 apontamentos"`. Rodei antes só
  `RelatorioPdf*Test`; passei a procurar o texto errado em todos os testes. Corrigido (exige o singular e proíbe o erro).
- **axe achou um defeito que já estava no ar:** `<small>` do cartão da próxima vistoria com 4,31:1 (`--muted` sobre `--tint`),
  visível só com uma vistoria agendada. Teste novo em `globals.test.ts` falhou antes; `--muted-strong` dá 5,38:1.
- **Leitura minha corrigida (D2):** `dispensados` da tela de confirmação são pontos que seguiram sem esclarecimento após falha
  técnica, não itens "inexistentes". A regra do selo foi escrita com a definição certa antes de implementar.
- **A colisão real do UX-01 estava na seção "Ambientes / Editar ambientes / 0 de 3"**, não só no cabeçalho de cima. Apareceu na
  captura de tela; o teste passou a medir as duas partes.
- Dois erros de teste meus, corrigidos: Tab antes de a tela carregar e seletor ambíguo de "Editar ambientes".
- A regra de "lacuna" da tela é mais estreita que "ambiente não suficiente" (ambiente com apontamento e fotos insuficientes
  não conta). O PDF segue a tela; se o dono preferir o critério mais largo, é uma decisão de produto nas duas pontas.

## Não executado ou fora do escopo

- Câmera física, VoiceOver falado e Safari em iPhone/iPad (sem aparelho aqui).
- `bash scripts/check-quality.sh` e `check-browser.sh` como scripts únicos (stack Docker): os mesmos gates foram rodados em
  separado; o CI do PR roda a versão oficial.
- UX-06 em E2E contra o código antigo: a falha foi provada na unidade; o E2E foi escrito já com a correção no build.
- PDF acessível (PDF/UA) e data passada no campo nativo "Outra data e hora" (D4).
- Qualidade da IA real (golden set) e o caso "login Google indisponível" do plano do GPT, que não apareceu nesta configuração.
