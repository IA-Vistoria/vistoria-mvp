# Design — superfícies de suporte

## Direção

As telas secundárias usam o mesmo shell claro do V1: fundo `--bg`, cartões
brancos com borda `--line`, teal para ação principal e lavanda somente para
realces de relatório/IA. A navegação inferior continua sendo o ponto de
retorno entre Início, Relatórios e Perfil.

## Estados

- Perfil: conteúdo local, com itens informativos claramente marcados como
  construção futura.
- Relatórios: `Carregando`, erro recuperável, vazio e lista clicável.
- Recuperação: formulário e confirmação neutra, sem enumeração de contas.
- Reset: formulário, erro neutro e estado ocupado.
- Câmera: diálogo modal com foco visual e ações de 44px.

## Implementação

Preferir classes semânticas em `globals.css`, lucide-react para ícones
funcionais e componentes existentes (`AsyncState`, `TabBar`, `BrandMark`). A
camada de serviço permanece a fronteira dos contratos HTTP.
