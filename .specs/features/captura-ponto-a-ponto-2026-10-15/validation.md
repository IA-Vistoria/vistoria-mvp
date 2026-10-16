# Validação — captura ponto a ponto (15/10/2026)

## Reprodução em produção (antes)
Brave logado, imóvel 326, Gemini `gemini-3.8-flash`, prompt v3, fotos sintéticas (geradas com `gemini-3.1-flash-image`):
Quarto 1ª foto geral → 4/6, 2ª → 5/6, 4ª → 6/6 sem detalhe; Banheiro 1 foto geral → 7/7. "Foto N" fora da ordem de envio.

## Evidência depois (local, mesma IA real, prompt v4) — n=5, indicativa, não é medição de precisão
| Caso | IA lista o alvo? |
|---|---|
| detalhe tomada, alvo tomadas | sim |
| foto da janela, alvo porta (errado) | **não** |
| detalhe janela, alvo janela | sim |
| foto do teto com porta cortada no canto, alvo porta | **não** (no v3 listava PORTA) |
| porta inteira, alvo porta | sim |

## Gates
| Gate | Resultado |
|---|---|
| Vitest (64 arquivos) | 751 passed, 0 failed |
| ESLint `src/features/vistoria` | sem erros |
| `tsc --noEmit` (após `next typegen`) | exit 0 |
| Backend `./mvnw test` | 1079 testes, 0 falhas, 1 skip |
| RED→GREEN | roteiro (AC-1..4), photo-reply (AC-5), ordem das fotos (AC-6), prompt v4 |

## Limites
- E2E (Playwright/Docker) não rodou: Docker indisponível; `e2e/` não tem asserções de cobertura.
- Fotos sintéticas; o Gemini real não foi medido com o golden set (`scripts/golden/`).
- Produção ainda roda o código antigo: nada foi publicado.
- A regra "2ª foto suficiente cobre o alvo" evita travar o cliente, mas aceita um alvo que a IA ainda não confirmou.
