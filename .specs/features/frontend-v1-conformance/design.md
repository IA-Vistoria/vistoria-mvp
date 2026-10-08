# Design e desenho técnico — frontend v1

## Direção escolhida

O `prototipo/v1/` é a referência oficial. A implementação usa superfícies
claras, teal como ação principal, lavanda para realces de IA, tipografia Inter
local já versionada e uma coluna mobile-first. O frontend preserva os nomes
semânticos dos tokens existentes para reduzir o risco de regressão, mas seus
valores passam a ser derivados explicitamente dos tokens do v1.

Tokens de referência do v1:

| Papel | Token | Valor |
| --- | --- | --- |
| Texto principal | `--ink` | `#14211F` |
| Texto secundário | `--muted` | `#64746F` |
| Borda | `--line` | `#E8E8E3` |
| Fundo | `--bg` | `#F5F5F2` |
| Primária | `--teal` | `#0F766E` |
| Primária secundária | `--teal2` | `#1E9A88` |
| Primária profunda | `--deep` | `#0B5B54` |
| Sucesso | `--menta` | `#DDF5EE` |
| Atenção | `--sand` | `#FBEBD3` |
| Erro | `--coral` | `#FBE0DA` |
| Realce de IA | `--lav` | `#ECE9FB` |

Os aliases atuais (`--canvas`, `--border`, `--primary`, `--success-bg`, etc.)
continuam disponíveis para não exigir uma alteração simultânea em todos os
componentes. Nenhum componente deve introduzir uma cor fora do sistema sem
justificativa.

## Arquitetura de implementação

- O App Router e as páginas existentes permanecem.
- Componentes de tela continuam responsáveis por orquestrar carregamento e
  ações de domínio, usando `vistoria-service.ts` como fronteira HTTP.
- CSS global concentra tokens, foco, movimento, alvos de toque e padrões
  compartilhados; estilos de conteúdo específicos permanecem próximos às
  telas até haver evidência de duplicação.
- `lucide-react` é usado para ações e estados que hoje usam emojis ou glifos.
- O frontend não inventa estados que o backend não fornece; quando o backend
  só informa um estado coarse-grained, a UI explica a limitação sem fabricar
  percentual de progresso.

## Mapeamento v1 → código

| Telas v1 | Componente real |
| --- | --- |
| 01 | `features/auth/AuthForm.tsx` |
| 02–04 | `features/onboarding/OnboardingScreen.tsx` |
| 05–06 | `features/home/HomeScreen.tsx` |
| 07 | `features/vistoria/ImovelNovoScreen.tsx` |
| 08 | `features/vistoria/PlanoScreen.tsx` |
| 09 | `features/vistoria/AmbientesScreen.tsx` |
| 10–12 | `features/vistoria/CapturaScreen.tsx` |
| 13 | `features/vistoria/GerandoScreen.tsx` |
| 14–15 | `features/vistoria/VerificacaoScreen.tsx` |
| 16 | `features/vistoria/ChecklistScreen.tsx` |
| 17 | `features/vistoria/RelatorioScreen.tsx` |

## Sequenciamento

1. Consolidar contrato, tokens, foco, movimento e alvos de toque.
2. Substituir ícones funcionais inconsistentes e estabilizar navegação e marca.
3. Ajustar telas do fluxo em grupos, mantendo os serviços HTTP intactos.
4. Validar no navegador nas três larguras, registrar evidências e fazer revisão
   independente.
