# Superfícies de suporte do frontend

## Objetivo

Levar as rotas reais que não aparecem nas 17 telas do protótipo V1 para a
mesma linguagem visual, acessível e responsiva do fluxo principal, sem criar
promessas de produto que o backend ainda não sustenta.

## Escopo

- `/perfil`: identidade do cliente, atalhos informativos e saída segura.
- `/relatorios`: carregamento, erro, estado vazio e abertura de relatório já
  formalizado.
- `/recuperar-senha` e `/reset-password`: solicitação neutra, erro seguro,
  redefinição por token e retorno ao login.
- `CameraPermissionSheet`: diálogo acessível e coerente com os tokens V1.

## Contratos preservados

- A lista de relatórios continua usando `GET /api/vistorias/minhas`.
- Recuperação continua usando os dois endpoints já existentes, sem expor se um
  email possui conta.
- Logout remove somente a sessão local e retorna a `/login`.
- Nenhuma funcionalidade informativa (`Lembretes`, `Ajuda`, prazo de garantia)
  será apresentada como disponível.
- Nenhuma alteração de backend, rota HTTP, banco ou migration.

## Critérios de aceite

- Cada rota tem título descritivo, estados assíncronos anunciáveis e controles
  com alvo mínimo de 44px.
- As telas usam a paleta centralizada do V1 e não dependem de estilos inline
  para a estrutura visual principal.
- Não há overflow horizontal em 390px, 768px ou 1440px.
- Os testes atuais de recuperação permanecem verdes e novos testes cobrem as
  superfícies de perfil, relatórios e permissão de câmera.
- `npm run lint`, `npm test -- --run` e `npm run build` passam.

## Fora do escopo

- Criar preferências, lembretes, ajuda, compartilhamento ou envio de email.
- Alterar autenticação, sessão, endpoints ou dados do backend.
