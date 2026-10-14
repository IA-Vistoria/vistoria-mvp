# Revisão de experiência — complemento fotográfico

Data: 14/10/2026. Auditoria visual concluída nos caminhos abaixo, com limites
explícitos. Não é homologação de todas as ações/dispositivos nem avaliação da
precisão da IA.

## Veredito

A experiência ficou mais compreensível: câmera alcançável, checklist sob demanda,
foto integral, registro de incerteza e revisão consciente de parcialidade.
A principal lacuna é que o app guia **quais itens fotografar**, mas ainda não guia
**quais dúvidas esclarecer**. Item registrado e ponto esclarecido não são o mesmo.

No publicado, após “Notei 2 pontos de atenção”, o app pede a porta (12–15).
No percurso local, a resposta cita a parede, mas pede outra geral; ao entrar nos
detalhes, pede piso/rodapé (23–24). No checklist, há Responder e retomar cômodos
sem foto, mas não complementar aquele ponto (26–29).

## Método, ambiente e preservação

- Skill de auditoria de experiência: navegação, capturas atuais e notas por etapa.
  Nenhuma suite, build ou lint executado; testes antigos não são evidência desta revisão.
- Publicado: https://vistoria-app.com, conta demo. Onboarding, vistorias já
  existentes, chat, histórico e prévia de exportação. Aviso de câmera avançado
  com autorização; nenhuma foto, arquivo, resposta ou vistoria alterada em produção.
- Local: http://127.0.0.1:8180. Usuário autorizou conta fictícia, nova vistoria e
  uploads de exemplo. Provider conferido como mock; perfis demo,test,e2e.
  Nenhuma IA paga. Caso 96, cinco cômodos, dois envios do MESMO arquivo
  `_backend/src/main/resources/demo/placeholder-ambiente.jpg`.
- É um placeholder, não foto de imóvel. As respostas de qualidade/achado são
  simulação: não demonstram inconsistência da IA real, comparação válida de dois
  ângulos nem ganho de precisão. O que foi avaliado foi a experiência do envio.
- Grafo existente consultado com captura/apontamento/imagem/alvo/consolidacao/
  evidencias/analise; saída truncada usada só para orientação. Não inferi ausência
  de capacidade por ausência de nó/aresta. Achados vêm da interface atual.
- 34 capturas salvas e inspecionadas nesta execução: desktop 1280×720 e celular 390×844.
  Resize instável foi rejeitado e recapturado. Não reutilizados prints antigos
  como evidência.
- Sem código de produto alterado, commit, push, PR ou deploy. Conta/caso fictícios
  locais preservados; um ponto ficou Não avaliado. Confirmação final cancelada,
  sem gerar documento local. Abas temporárias fechadas e viewport restaurada.
  Nenhuma senha/token pessoal salvo nos documentos ou nas imagens.

## Prioridades

### P1 — Foto complementar ligada ao ponto, não outra foto solta

Evidência:12–15,23–24,26–29.

1. Mostrar título, localização e foto original de cada ponto. Se houver dois,
   permitir escolher qual esclarecer; não pedir uma foto genérica dos dois.
2. Oferecer “Fotografar detalhe deste ponto” no resultado e no checklist, com dica
   de enquadramento junto da área marcada. Manter “Continuar roteiro” e “Agora não”.
3. Preservar a primeira imagem e identificar a nova como complemento daquele ponto
   durante câmera/galeria/envio/retomada.
4. Reavaliar considerando o conjunto e explicar o que a nova evidência acrescentou:
   indício reforçado, evidência ainda insuficiente ou indício não sustentado nas fotos.
   Isso é uma direção de experiência; análise conjunta real ainda precisa ser desenhada.
5. Não confirmar um problema automaticamente só porque chegou outra foto.
   Separar conclusão da IA da resposta humana e preservar versões/discordâncias.

Não exigir detalhe para toda foto nem iniciar recapturas infinitas. Pedir quando
acrescenta informação, permitir pular e manter dúvida visível até o relatório.
Mais fotos, sem relação e informação nova, não garantem maior precisão.

### P1 — Checklist com dois objetivos

Evidência:14,25–27,30–31.

Separar “Itens registrados” de “Pontos a esclarecer”. Um item pode estar fotografado
e ainda ter uma suspeita. Permitir complementar item coberto sem remover a foto
e sem refazer todos os cômodos. Não dar a mesma aparência de resolvido a cobertura,
resposta registrada e confirmação.

### P2 — Progresso não pode parecer aprovação

Evidência:5–6,12–14,22–23,30–31.

Nomear a métrica ou trocar porcentagens concorrentes por contagens: ambientes com
foto, itens registrados, pontos a esclarecer e respostas registradas.
“1/1 conferidos” após Não avaliado pode ser “1 resposta registrada; 1 ponto não avaliado”.
No fechamento, “ambiente com fotos aproveitáveis” é mais específico que “evidência
suficiente”, que pode soar como cobertura completa.

### P2 — Resultado claro antes da próxima ação

Evidência:12–13,23–24,27–29,33.

Com vários pontos, não mostrar só a quantidade. Dar títulos/localizações e uma ação
por vez. No celular, manter pergunta e respostas no mesmo contexto, evitando que
a pergunta saia da área visível. Trazer dicas da Ajuda ao momento da foto e evitar
instruções concorrentes de aproximar e mostrar ambiente inteiro.

### P2 — Exportação adequada ao resultado

Evidência:9–11.

Com zero pedidos, a prévia deve ser mensagem de registro, não pedido de “correção
dos 0 pontos”. Distinguir data da vistoria de formalização: no exemplo aparecem 08/10
e “feita em 10/10”, sem explicar significados. Preservar copy honesta de envio.
Reduzir rodapé dominante; excluir fica em “Mais opções”, não junto da exportação.

### P2 — Permissão e confiança no momento certo

Evidência:2–4,7,19,32–34.

Permitir consultar fotos/usar galeria sem pedir câmera na entrada do cômodo.
Pedir câmera ao fotografar. Harmonizar promessa do tutorial com indícios/limites da
Ajuda. Frases categóricas sobre assinar merecem revisão de conteúdo; não houve
avaliação jurídica aqui. Resolver aprovação da política, sem esconder o rascunho.

### P3 — Polimento posterior

Evidência:8,18–20.

Ajustar “Continuar no Sala/Cozinha”, tornar “Escolher ambientes” mais direto e reduzir
chips de adicionar simultâneos. Resumo de esclarecimentos no histórico é candidato
posterior; necessidade de busca em lista longa não foi demonstrada.

## Dinâmica recomendada

Foto geral → resultado localizado → escolher ponto → complemento vinculado →
resultado revisado com limites → resposta da pessoa → próximo item.

A pessoa precisa saber **o que chamou atenção, onde fotografar, por que outra foto
ajuda e o que mudou depois dela**. Se não puder esclarecer, registrar a dúvida.
Preservar captura acessível, foto integral e confirmação explícita de parcialidade.

## Limites e caminhos não concluídos

- Não avaliada IA real, acurácia, falsos positivos/negativos ou comparação de fotos
  reais. Nenhuma fotografia física nem permissão nativa de câmera concedida.
- Google/recuperação reais, senha, envio a terceiros, exclusões, aparelho físico,
  teclado virtual e leitor de tela real não concluídos. Não alegar conformidade
  de acessibilidade, jurídica ou profissional.
- Etapa intermediária de geração passou sem captura aceita; não medi duração da
  análise. Resultado do checklist foi inspecionado.
- PDF preexistente publicado observado pela tela/preview, sem revalidar o documento
  como saída da versão atual do gerador. PDF local novo não formalizado/gerado.
- Parcialidade é válida: não recomendo bloquear relatório por confirmação impossível.
  Limitações visíveis são parte da solução.

## Jornada — capturas atuais e notas

Cada passo abaixo traz a imagem efetivamente inspecionada e seu estado geral.
São dados demo ou fictícios; respostas simuladas não provam resultado de IA real.

### 01 — Entrada

Estado geral: **Clara**. Login, conta, demo e recuperação visíveis. Não usei senha pessoal nem login Google.

![01 — Entrada](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/01-login-publicado.jpg)

### 02 — Introdução

Estado geral: **Boa, promessa forte**. Explica fotografar e analisar; não prepara a pessoa para esclarecer uma suspeita com outra foto. ‘Eu aponto’ pode soar conclusivo.

![02 — Introdução](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/02-introducao-publicada.jpg)

### 03 — Roteiro apresentado

Estado geral: **Claro**. A progressão por ambiente é compreensível. Cobrir o cômodo e investigar um ponto ainda não são objetivos distintos na apresentação.

![03 — Roteiro apresentado](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/03-introducao-fotos.jpg)

### 04 — Promessa do documento

Estado geral: **Com ressalva de confiança**. PDF é um destino claro. ‘Antes de assinar o recebimento’ aproxima o texto de uma orientação de decisão; não houve revisão jurídica.

![04 — Promessa do documento](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/04-introducao-relatorio.jpg)

### 05 — Início

Estado geral: **Organizado, progresso pouco explicado**. 25% aparece junto de 1/1 ambientes fotografados. Falta indicar claramente o que falta: fotos, respostas ou esclarecimentos.

![05 — Início](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/05-inicio-demo.jpg)

### 06 — Ambientes publicados

Estado geral: **Conclusão visual excessiva**. 100% e ‘Todos os ambientes fotografados’ coexistem com Sala 5/6 itens registrados. Métricas diferentes parecem a mesma conclusão.

![06 — Ambientes publicados](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/06-ambientes-publicado.jpg)

### 07 — Revisitar e câmera

Estado geral: **Barreira**. ‘Revisitar Sala’ pede câmera antes de distinguir consultar, galeria e fotografar. ‘Agora não’ devolve aos ambientes, sem abrir o chat. Depois avancei o aviso com autorização; nenhuma câmera física foi ativada.

![07 — Revisitar e câmera](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/07-permissao-antes-da-captura.jpg)

### 08 — Histórico

Estado geral: **Simples**. Título e data permitem achar o relatório. Não informa pontos esclarecidos ou inconclusivos; lista longa não foi observada.

![08 — Histórico](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/08-relatorios-publicado.jpg)

### 09 — Relatório final

Estado geral: **Acessível, resumo incompleto**. 2 fotos/0 apontamentos/4 ambientes não esclarecem cobertura. Rodapé com quatro ações, incluindo excluir, ocupa espaço importante.

![09 — Relatório final](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/09-relatorio-publicado.jpg)

### 10 — Conteúdo do relatório

Estado geral: **Honesto, denso**. Não chama ausência de apontamentos de aprovação. Fontes e limites existem, mas conteúdo longo disputa espaço com o rodapé fixo. PDF preexistente não comprova a versão atual do gerador.

![10 — Conteúdo do relatório](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/10-relatorio-conteudo.jpg)

### 11 — Preparar envio

Estado geral: **Boa revisão, texto incoerente**. Prévia editável e aviso de que app não envia são bons. Mensagem pede correção de 0 pontos. Data ‘feita em 10/10’ difere do 08/10 exibido no relatório, sem significado claro. Não copiei nem compartilhei.

![11 — Preparar envio](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/11-preparar-envio.jpg)

### 12 — Chat publicado após suspeita

Estado geral: **Lacuna principal**. ‘Notei 2 pontos de atenção’ não nomeia/localiza os dois; logo depois o CTA pede porta. Não aparece ação para aproximar a foto daquele ponto.

![12 — Chat publicado após suspeita](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/12-chat-publicado.jpg)

### 13 — Chat no celular

Estado geral: **Legível, ação desalinhada**. Conversa e câmera acessíveis em 390×844. Topo 100% e cobertura 5/6 (83%) parecem conflitantes; suspeita continua subordinada ao próximo item.

![13 — Chat no celular](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/13-chat-celular.jpg)

### 14 — Checklist de captura

Estado geral: **Bom para cobertura, fraco para investigar**. Itens cobertos são linhas não selecionáveis. Só porta pendente oferece ação. Pontos da foto não aparecem como pendência neste painel.

![14 — Checklist de captura](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/14-checklist-captura.jpg)

### 15 — Ações da foto

Estado geral: **Lacuna confirmada**. ‘Mais ações’ da foto com dois pontos oferece apenas remover. Não complementa, mostra o ponto ou pede outro ângulo. Não removi nada.

![15 — Ações da foto](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/15-acoes-da-foto.jpg)

### 16 — Cadastro local

Estado geral: **Simples**. Formulário pequeno. Conta fictícia criada apenas localmente com autorização específica; nenhum destinatário de e-mail real, segredo pessoal ou cadastro em produção.

![16 — Cadastro local](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/16-cadastro-local.jpg)

### 17 — Primeiro uso local

Estado geral: **Bom**. Estado vazio explica o próximo passo e dá uma única ação principal.

![17 — Primeiro uso local](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/17-inicio-vazio-local.jpg)

### 18 — Identificar imóvel

Estado geral: **Bom**. Nome e data agendada opcional são claros. ‘Escolher ambientes’ seria mais direto que ‘Montar plano’, mas não é prioridade estrutural.

![18 — Identificar imóvel](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/18-nova-vistoria.jpg)

### 19 — Montar ambientes

Estado geral: **Bom, muitas opções**. Lista inicial editável ajuda. Muitos chips competem por espaço; recado ‘Não assine o termo’ é categórico, diferente do tom informativo da ajuda. Não removi ambientes.

![19 — Montar ambientes](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/19-plano-ambientes.jpg)

### 20 — Roteiro inicial

Estado geral: **Claro**. Cômodos e ação sugerida são visíveis. Pequeno ajuste de linguagem em ‘Continuar no Sala’.

![20 — Roteiro inicial](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/20-roteiro-local.jpg)

### 21 — Antes da primeira foto

Estado geral: **Utilizável**. Nome, cômodo e câmera claros. Duas falas repetem visão geral; contador não explica qual parede registrar nem o motivo da meta de quatro.

![21 — Antes da primeira foto](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/21-chat-primeira-foto.jpg)

### 22 — Primeiro resultado local

Estado geral: **Recaptura clara, métricas confusas**. Mock devolveu insuficiente: refazer é claro, mas topo já20% com cobertura0/6. ‘Aproximar’ e ‘mostrar ambiente inteiro’ competem. Substituir e refazer parecem alternativas similares.

![22 — Primeiro resultado local](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/22-resultado-primeira-local.jpg)

### 23 — Segunda imagem local

Estado geral: **Envio funciona, vínculo ausente na experiência**. Outro envio vira Foto2/Visão geral. Mock aponta umidade na parede; ação sugerida é visão geral3/4, não esclarecimento. Foram dois envios do MESMO arquivo de exemplo, não um par real de ângulos.

![23 — Segunda imagem local](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/23-segunda-foto-local.jpg)

### 24 — Entrar nos detalhes

Estado geral: **Lacuna de prioridade**. Ao pular para detalhes, o alvo é piso/rodapé, não a parede com a suspeita citada. O roteiro de cobertura continua mandando.

![24 — Entrar nos detalhes](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/24-detalhes-sem-vinculo.jpg)

### 25 — Retomada local

Estado geral: **Parcialidade acessível**. ‘Gerar checklist com o que já tenho’ é honesto. Sala tem marca verde apesar da suspeita; próximo cômodo não menciona esclarecimento pendente.

![25 — Retomada local](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/25-retomada-ambientes-local.jpg)

### 26 — Checklist de conferência

Estado geral: **Honesto, complemento genérico**. Apontamento nomeado e quatro cômodos sem foto visíveis. Retomar fotos está ligado aos cômodos sem foto; o ponto da Sala só oferece Responder.

![26 — Checklist de conferência](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/26-checklist-conferencia-local.jpg)

### 27 — Verificar apontamento

Estado geral: **Boa evidência, falta complemento**. Foto, região aproximada e origem automática visíveis; respostas só depois de carregar a foto. Não há nova foto deste ponto. Gravidade aparece sem estado de esclarecimento; a pergunta fica acima da área visível no scroll observado.

![27 — Verificar apontamento](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/27-verificacao-local.jpg)

### 28 — Foto integral

Estado geral: **Boa para inspecionar**. Zoom e região aproximada ajudam. Modal mostra uma foto e não oferece anexar detalhe. Esta ocorrência não prova que o backend não suporta grupos de imagens.

![28 — Foto integral](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/28-foto-inteira-local.jpg)

### 29 — Outra observação

Estado geral: **Texto claro, sem complemento visual**. Campo e cancelar acessíveis; observação não aceita foto. Não escrevi nem enviei texto.

![29 — Outra observação](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/29-observacao-sem-foto.jpg)

### 30 — Incerteza registrada

Estado geral: **Melhor confiança, contagem ambígua**. ‘Respostas registradas’ e ‘Não avaliado’ são honestos. ‘1/1 conferidos’ ainda pode parecer confirmação. Ação de foto permanece ligada aos quatro cômodos vazios.

![30 — Incerteza registrada](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/30-checklist-nao-avaliado.jpg)

### 31 — Revisão final

Estado geral: **Forte para confiança**. Lacunas, não avaliado, imutabilidade e ciência explícita estão claros. Preservar isso. Falta oferecer detalhe do ponto antes do fechamento; ‘Gerar relatório parcial’ seria mais neutro. Não confirmei a formalização.

![31 — Revisão final](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/31-revisao-final-parcial.jpg)

### 32 — Perfil

Estado geral: **Organizado**. Ajuda, privacidade e limites da IA acessíveis. Não editei conta, senha ou nome nem realizei exclusão.

![32 — Perfil](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/32-perfil-local.jpg)

### 33 — Ajuda

Estado geral: **Bom conteúdo, pouco contextual**. A própria ajuda recomenda geral+detalhes dos pontos que chamam atenção. Falta transformar essa orientação em ação no chat/checklist.

![33 — Ajuda](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/33-ajuda.jpg)

### 34 — Privacidade

Estado geral: **Transparente, aprovação pendente**. Documento declara rascunho e lacunas operacionais. Não esconder o aviso por estética: resolver a aprovação humana. Não houve avaliação jurídica.

![34 — Privacidade](/Users/teste/Projetos/Programacao/java/vistoria-mvp/.specs/features/revisao-ux-complemento-fotografico-2026-10-14/evidencias/34-privacidade.jpg)

## Próximo passo

Planejar primeiro o complemento fotográfico por ponto e seus estados de incerteza;
não iniciar implementação ou efeitos externos a partir desta auditoria.
