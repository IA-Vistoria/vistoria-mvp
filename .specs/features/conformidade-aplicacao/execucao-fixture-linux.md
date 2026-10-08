# T58: identidade da fixture de uploads

PASS local: quatro testes de durabilidade e todos os33 testes de infraestrutura aprovados em2026-10-08. CI Linux do novo HEAD permanece obrigatório antes do merge.

## Precondição, arquivos e resultado esperado

O runtime usa UID10001 e uploads0700. O runner Linux tem outro UID. Corrigir somente a fixture de teste e sua rastreabilidade; preservar os mesmos bytes esperados, recriação, backup, conflitos e isolamento de stacks. Não alterar prepare-uploads.py nem abrir permissões de produção.

## RED e GREEN

CI2 https://github.com/IA-Vistoria/vistoria-mvp/actions/runs/37762264464, HEAD9d532e3: backend625/624aprovados/1skip e frontend63 por base aprovados. Infra falhou com6erros: leitura/iterdir host nos três cenários e respectiva limpeza. `/tmp/vistoria-pr11-ci2-failed.log` contém PermissionError em uploads de dono diferente; a barreira bloqueou Oracle/browser/deploy.

A fixture agora inspeciona o bindmount read-only por um container do mesmo UID10001 do runtime. O cleanup LIFO desliga somente seu projeto e recupera ownership somente da TemporaryDirectory própria, antes de removê-la. O diretório de uploads continua0700. A assertion de conflito continua lendo pelo host porque a preparação aborta antes da troca de ownership.

- `python3 -m unittest discover -s _infra/tests -p 'test_upload_durability.py'`:4/4, exit0; `/tmp/vistoria-t58-focused.log`.
- `python3 -m unittest discover -s _infra/tests -p 'test_*.py'`:33/33, exit0; `/tmp/vistoria-t58-infra.log`.
- Execução local macOS/Docker Desktop não substitui o gate remoto Ubuntu; ele deve passar no SHA a mergear.

## Adequação dos testes

Referências relativas a `_infra/tests/test_upload_durability.py`. As assertions preservam valores exatos; nenhuma removida, ignorada ou enfraquecida.

| Critério | Evidência arquivo:linha e assertion | Resultado definido | Coberto |
| --- | --- | --- | --- |
| Byte novo e original após recreate | :84 `assertNotEqual(before, self.container())`; :87 `assertEqual(self.inspect_uploads('cat', '/app/uploads/nova.jpg'), b'nova-foto')`; :88 cat original | Container recriado e bytes iguais | Sim |
| Backup e primeira montagem | :93 running=false; :94 bytes original; :96 len(backups)=1; :97 bytes backup; :101/:103 bytes após montagem e repetição | Bytes preservados e preparação idempotente | Sim |
| Conflito mantém ambos os arquivos | :110 returncode!=0; :111 foto-diferente; :113 running=true; :114 foto-original | Abort sem sobrescrever e serviço disponível | Sim |
| Diretório novo privado ao runtime | :120 ls vazio; :121 id=10001; :122 stat mode=700 | Vazio, usuário runtime e acesso privado | Sim |
| Cleanup limitado e executável | :27-35 TemporaryDirectory e ordem LIFO; :43-48 bind exclusivo da fixture; quatro tests terminam OK | Somente stack/diretório próprios | Sim |

| Assertions | Requisito | Manter |
| --- | --- | --- |
| :84-88/:93-103 preservação e backup | QA-10/T58 | Sim |
| :110-114 conflito | QA-10/T58 | Sim |
| :119-122 diretório e runtime | QA-10/T58 | Sim |
| Infra33 + CI do HEAD | QA-17/QA-18/T58 | Sim |

Adequação: resultados definidos preservados, bytes e estado reais, sem mocks do Docker ou relaxamento de segurança. Convenção unittest da infraestrutura e contrato AGENTS seguidos. O inventário também corrige o estado legado observado EM_RASCUNHO e classifica browser4 como histórico, superado por browser5; T56 inconclusivo continua registrado.
