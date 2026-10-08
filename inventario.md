# Inventário de páginas e promessas — fase 6

Classificação baseada nas rotas reais em `_frontend/src/app` e nos componentes renderizados. `Implementada` significa que a ação existe e foi conferida no código; não significa que o caminho E2E inteiro esteja aprovado.

| Página | Estado | Ações visíveis e observações |
|---|---|---|
| `/login` | Implementada | Entrar, criar conta, demo condicional, Google condicional, aviso de sessão expirada. Recuperação é texto sem ação: pendente de T37. |
| `/register` | Implementada | Nome, email, senha, criar conta e voltar ao login. |
| `/onboarding` | Implementada | Avançar/pular slides e iniciar cadastro de imóvel. |
| `/` | Implementada | Home protegida, nova vistoria, relatórios, perfil e logout conforme estado da sessão. |
| `/perfil` | Implementada | Exibe identidade da conta; não promete edição de perfil. |
| `/relatorios` | Implementada | Lista relatórios e estado vazio; não implementa envio externo. |
| `/imovel/novo` | Implementada | Endereço, tipo e roteiro; submissão cria vistoria real. |
| `/imovel/[id]/plano` | Implementada | Confirma plano e navega para ambientes. |
| `/imovel/[id]/ambientes` | Implementada | Lista ambientes, progresso, estados de análise e avanço para geração. |
| `/imovel/[id]/captura/[ambienteId]` | Implementada | Upload de imagem, preview, reenvio e conclusão do ambiente; câmera física fica em UAT. |
| `/imovel/[id]/gerando` | Implementada | Polling de análises e estados concluído/falhou; não fabrica sucesso. |
| `/imovel/[id]/checklist` | Implementada | Achados por ambiente, pendências e reabertura para novas fotos. |
| `/imovel/[id]/verificacao` | Implementada | Concordar, contestar e contexto por achado; estados inválidos dependem do backend. |
| `/imovel/[id]/relatorio` | Implementada com ressalva | Download PDF e formalização chamam endpoints reais; “enviar à construtora” só persiste a formalização, sem entrega externa. |

## Promessas não implementadas como funcionalidades novas

- Perfil: apenas leitura; não criar edição sem decisão de produto.
- Recuperação: texto sem link funcional; contrato está na fase 7 e não foi implementado aqui.
- Envio à construtora: ação não envia email/HTTP externo; mensagem deve ser entendida como formalização persistida. Não criar serviço novo nesta fase.

## Conferências de interface

- Todos os campos de formulário usam `label`/`htmlFor` ou nome acessível nos componentes examinados.
- Estados de carregamento, erro e vazio aparecem em `AsyncState`, telas de autenticação, ambientes, geração e relatórios.
- Navegação por teclado usa elementos `button`, `a` e `input` nativos; foco físico e câmera real permanecem UAT.
- Playwright real: stack via nginx, login inválido, cadastro/login/reload, Google controlado e viewport móvel foram executados; captura real possui run verde após limpeza da stack.
