# Ambiente de desenvolvimento — como cada dev conecta

## Validação automatizada local (2026-10-08)

Os testes de conformidade usam banco e arquivos descartáveis. Não carregam
wallet, configuração OCI pessoal nem credenciais do ambiente compartilhado.
A seção histórica de smoke abaixo continua separada e exige autorização.

No macOS Apple Silicon, preparar Java 21 e iniciar o Docker instalado:

```bash
brew install openjdk@21
export JAVA_HOME="$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home"
export PATH="$JAVA_HOME/bin:$PATH"
orbctl start
java --version
docker info
cd _backend
./mvnw --version
./mvnw test
```

Use `JAVA_HOME`/`PATH` no shell de teste; não é necessário alterar o JDK global
nem criar symlinks com sudo. No frontend, use `npm ci`, `npm test`,
`NEXT_PUBLIC_API_URL=/api npm test`, `npm run lint`, `npx tsc --noEmit` e
`npm run build`. Testes com base `/api` reproduzem a configuração do deploy.

Ambiente comprovado nesta execução: Java OpenJDK 21.0.12.1, Maven Wrapper
3.9.16, Docker Engine 29.4.0, Node 24.21.0 e npm 11.19.0. Resultados
da aplicação estão no inventário TLC; disponibilidade do runtime não prova
que todos os testes do produto passaram.

## Objetivo

Deixar claro o passo a passo que cada pessoa do time segue para conseguir
rodar a aplicação localmente conectada ao **ambiente real** de
desenvolvimento e teste na OCI — não um ambiente mockado, não uma cópia
pessoal de infraestrutura. Todo mundo (devs e a VM) usa o mesmo compartment,
bucket, banco e Generative AI compartilhados.

## 1. Acesso ao grupo OCI (feito pelo admin)

O administrador do projeto adiciona o usuário OCI da pessoa ao grupo
`vistoria-mvp-devs` (criado pelo Terraform, ver [terraform.md](terraform.md)):
Console → **Identity & Security → Domains → Groups → `vistoria-mvp-devs` →
Add User**. Sem isso, nenhum passo abaixo funciona, mesmo com a chave de API
certa. Isso não é automatizado por Terraform porque a lista de pessoas muda
com frequência maior que a infraestrutura em si.

## 2. Gerar sua chave de API pessoal

Console → ícone de perfil (canto superior direito) → **User settings** →
**API keys** → **Add API key** → **Generate API Key Pair**. Baixe a chave
privada e mova pra fora de qualquer pasta de projeto:

```bash
mkdir -p ~/.oci
mv ~/Downloads/<sua-chave>.pem ~/.oci/vistoria-mvp-api-key.pem
chmod 600 ~/.oci/vistoria-mvp-api-key.pem
```

A OCI mostra um bloco `[DEFAULT] user=... fingerprint=... tenancy=...
region=...` — copie pra `~/.oci/config`, ajustando `key_file` pro caminho
acima. **Esse arquivo nunca vai pro git** (já está no `.gitignore` do
projeto, que foi o primeiro commit do repositório, antes de qualquer outro
código).

## 3. Valores do ambiente compartilhado (não sensíveis)

Vêm do output do Terraform (`terraform output` em `terraform/environments/dev`)
e não mudam por pessoa:

| Variável | Valor |
|---|---|
| Região | `sa-saopaulo-1` |
| Compartment OCID | `ocid1.compartment.oc1..aaaaaaaaogefvhjugrkowz3p5bbtqjvypatdq4c7qtqebn2ef4bciyi44xuq` |
| Bucket de fotos | `vistoria-fotos` |
| Autonomous DB (TNS aliases) | `vistoriadb_high`, `vistoriadb_medium`, `vistoriadb_low` |

## 4. Modelo configurável no adaptador atual

O backend usa `google.gemini-2.5-flash` como default do OCI Generative AI
On-Demand (servido pelo catálogo da própria OCI, não é uma chamada direta à
API do Google). O valor não está fixado na regra de negócio: configure-o por
`OCI_GENAI_MODEL_ID`. Antes do smoke real, confirme no catálogo da região e da
tenancy se o identificador continua disponível — a OCI aposenta modelos com
frequência (já aconteceu com `meta.llama-3.2-90b-vision-instruct`, que saiu
do Playground mas continuava aparecendo no catálogo antigo da API
`ListModels`). Uma resposta `404` é tratada como falha real; o sistema não
troca silenciosamente para mock ou outro modelo.

## 5. Testando cada serviço isoladamente (antes de rodar a aplicação)

Scripts em `scripts/smoke-tests/` (nenhum segredo hardcoded, tudo via
variável de ambiente):

```bash
pip install -r scripts/smoke-tests/requirements.txt
```

### Object Storage

```bash
OCI_COMPARTMENT_ID=ocid1.compartment.oc1..aaaaaaaaogefvhjugrkowz3p5bbtqjvypatdq4c7qtqebn2ef4bciyi44xuq \
OCI_BUCKET_NAME=vistoria-fotos \
python scripts/smoke-tests/test_object_storage.py
```
Sobe um objeto pequeno, lê de volta, apaga. Validado ✅ em 2026-09-19.

### Generative AI

O smoke canônico do backend, com gate explícito de custo e fixture sintética,
está em [`../../app-poc/docs/oci-genai-smoke.md`](../../app-poc/docs/oci-genai-smoke.md).
Os scripts Python desta pasta são utilitários históricos para diagnóstico
isolado e não substituem o teste do adaptador Java atual.

Se der `429 throttled`: é limite de requisições da conta, não erro de
config — espere um pouco e tente de novo. Se der `404 not found`: o modelo
que você escolheu foi descontinuado, rode `list_available_models.py` de novo
e confira contra o Playground do console.

### Autonomous Database (wallet)

Peça ao administrador, por um canal seguro (gerenciador de senhas — **nunca**
chat ou e-mail):
- o arquivo do wallet (`vistoria-mvp-db-wallet.zip`)
- a senha do wallet
- usuário e senha do banco

Descompacte o wallet (não aponte pro `.zip` direto) e rode:

```bash
unzip vistoria-mvp-db-wallet.zip -d ./wallet   # ./wallet já está no .gitignore

WALLET_DIR=./wallet \
DB_USER=ADMIN \
DB_PASSWORD=<senha-do-banco> \
WALLET_PASSWORD=<senha-do-wallet> \
DB_DSN=vistoriadb_high \
python scripts/smoke-tests/test_autonomous_db.py
```
Validado ✅ em 2026-09-19.

## 6. Rodando a aplicação de verdade

Depois dos testes acima passarem:

1. Clone o monorepo e entre na pasta `app-poc/` (prova de conceito técnica
   — o produto real está sendo construído em `_frontend/`/`_backend/`, ver
   `../../README.md`).
2. Copie `.env.example` para `.env`, preenchendo o caminho do seu
   `~/.oci/config` e o OCID do compartment (seção 3 acima).
3. Para desenvolvimento com `config_file` (seu laptop): rode
   `docker compose -f docker-compose.yml -f docker-compose.oci-config.yml up
   --build`. Para workload na própria OCI: use `OCI_AUTH_MODE=instance_principal`
   e suba só o compose base, sem montar chave privada no container.
4. Acesse `http://localhost` (porta publicada pelo Nginx local) e teste o
   fluxo.

## Por que a conexão com o banco não muda entre laptop e VM

A conexão com a Autonomous Database é sempre via wallet (usuário/senha +
mTLS) — isso é **igual** no laptop do dev e na VM de produção do MVP, não
depende de instance principal nem de API key. Só a autenticação com Object
Storage e Generative AI muda entre os dois ambientes, e isso já é resolvido
pelo `OCI_AUTH_MODE` no próprio código (ver `../spec/joao/backend-mvp.md`, seção de
autenticação) — nenhum código muda, só a variável de ambiente.

## O que cada dev NÃO precisa fazer

- Não precisa rodar nenhum modelo de IA localmente.
- Não precisa subir sua própria Autonomous DB, bucket, ou instância de
  Generative AI. Todos usam o mesmo ambiente compartilhado.
- Não precisa ter acesso de administrador do tenant OCI, só a permissão de
  grupo definida na policy.
- Não precisa da VM pra desenvolver — só do próprio `docker compose up`
  autenticado contra o ambiente compartilhado.

## Critério de pronto

- Uma pessoa nova no time, seguindo só este documento, consegue sair de
  "conta OCI criada" para "vendo o frontend local com o backend respondendo"
  sem precisar perguntar nada a mais para o resto do time.
