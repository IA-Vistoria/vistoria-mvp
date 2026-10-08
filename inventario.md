# Inventário de páginas e promessas — fase 6

Critério: `implementada` exige rota e ação reais; `ausente` indica função que não existe; `decisão pendente` não autoriza criar serviço. As 14 rotas são exercitadas contra frontend compilado, nginx, backend e banco reais em `e2e/paginas.spec.ts`; fluxos profundos estão em `auth`, `captura` e `relatorio`.

| Página (14) | Ações visíveis e estado | Classificação / evidência |
|---|---|---|
| `/login` | Email/senha, entrar, criar conta, Google condicional, demo condicional, aviso de expiração | Login e erro `401` implementados (`auth.spec.ts`); Google controlado só na borda externa (`auth-google.spec.ts`). Recuperação ausente nesta fase; decisão da fase 7. |
| `/register` | Nome, email, senha, criar conta, voltar | Cadastro real implementado; onboarding e JWT em `auth.spec.ts`. |
| `/onboarding` | Avançar, voltar/pular, iniciar cadastro | Navegação implementada; pular testado em `auth.spec.ts`. |
| `/` | Nova vistoria, retomar, relatórios, perfil | Navegação implementada; isolamento de contas em `auth.spec.ts`. |
| `/perfil` | Identidade da sessão e sair | Logout implementado/testado. Quatro cartões são texto estático, sem ação: imóveis aponta à home; lembretes, garantia e ajuda indisponíveis. Edição de perfil ausente. |
| `/relatorios` | Lista, abrir relatório, estado vazio | Implementada; lista vazia verificada em `paginas.spec.ts`. Não há envio externo. |
| `/imovel/novo` | Endereço, tipo, ambientes, montar plano; memorial/planta “Em construção” | Criação implementada (`captura.spec.ts`). Upload de memorial/planta ausente e sinalizado. |
| `/imovel/[id]/plano` | Começar, salvar para depois, voltar | Implementada; vistoria já persistida. “Salvar” retorna à home sem prometer lembrete. |
| `/imovel/[id]/ambientes` | Abrir ambiente, submeter análise completa/parcial, retomar pendências | Implementada; `captura.spec.ts` e `relatorio.spec.ts`. |
| `/imovel/[id]/captura/[ambienteId]` | Seletor/câmera, enviar/repetir foto, concluir, voltar | Upload e bytes persistidos (`captura.spec.ts`); câmera física exige UAT. Arquivo inválido recusado. |
| `/imovel/[id]/gerando` | Aguardar/polling, avançar, tentar novamente em erro | Implementada; sucesso e falha controlada em `relatorio.spec.ts` e `relatorio-falha.spec.ts`. |
| `/imovel/[id]/checklist` | Achados, reabrir ambiente, prosseguir | Implementada; reabertura preserva foto, limpa dados derivados (`relatorio.spec.ts`). |
| `/imovel/[id]/verificacao` | Concordar, contestar com texto, contexto, próximo ambiente, finalizar | Implementada; validações e falha de formalização em `relatorio.spec.ts`. |
| `/imovel/[id]/relatorio` | Baixar PDF, formalizar, voltar | Formalização persiste `RELATORIO_DISPONIVEL`; PDF real. Envio à construtora **ausente**; interface não promete entrega. |

## Promessas e limites

- Perfil: cartões estáticos não foram promovidos a ações; sem edição, lembrete automático ou cálculo de garantia.
- Recuperação: ausência explicitada; fase 7 tem contrato próprio. Nenhum link de reset “de fachada”.
- Envio à construtora: backend apenas formaliza e fornece download; não há email, webhook ou confirmação de entrega.
- “Salvar para o dia da chave”: a vistoria já existe no banco; o botão retorna à home. Foi retirada a promessa falsa de aviso automático.
- Viewport móvel e overflow horizontal são cobertos pelo Playwright. Teclado/foco, câmera física e leitor de tela ainda exigem UAT complementar; controles examinados usam elementos nativos e nomes acessíveis, mas isso não equivale a auditoria integral.

Loading, erro e vazio foram inspecionados em autenticação, ambientes, geração, relatório e lista. O E2E cobre sessão expirada, credencial inválida, upload inválido, IA falha, formalização recusada e lista vazia; essas respostas não viram sucesso visual.
