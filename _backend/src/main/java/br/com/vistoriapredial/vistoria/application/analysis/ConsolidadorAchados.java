package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.application.review.RevisaoAchado;
import br.com.vistoriapredial.vistoria.domain.AmbienteVistoria;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.domain.TipoDefeito;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Consolidador determinístico e sem estado de achados de vistoria (Q2).
 * Unifica achados repetidos no mesmo cômodo/elemento/defeito e separa a poeira/sujeira
 * como notas de limpeza pendente por cômodo.
 */
public class ConsolidadorAchados {

    public record MembroApontamento(long imagemId, int indiceAchado) {}

    public record AmbienteInfo(Long id, String nome, int ordem) {
        public static AmbienteInfo de(AmbienteVistoria ambiente) {
            return new AmbienteInfo(ambiente.getId(), ambiente.getNome(), ambiente.getOrdem());
        }
    }

    public record Apontamento(
            String id,
            Long ambienteId,
            String ambienteNome,
            ElementoInspecao elemento,
            TipoDefeito defeito,
            String titulo,
            AnaliseVistoria.GravidadeAchado gravidade,
            AnaliseVistoria.ConfiancaAchado confianca,
            MembroApontamento representante,
            List<MembroApontamento> membros,
            List<Long> fotos,
            boolean respondido,
            String decisao,
            MembroApontamento origemComplemento,
            UUID complementoAtualId
    ) {
        public Apontamento(
                String id, Long ambienteId, String ambienteNome, ElementoInspecao elemento, TipoDefeito defeito,
                String titulo, AnaliseVistoria.GravidadeAchado gravidade, AnaliseVistoria.ConfiancaAchado confianca,
                MembroApontamento representante, List<MembroApontamento> membros, List<Long> fotos,
                boolean respondido, String decisao) {
            this(id, ambienteId, ambienteNome, elemento, defeito, titulo, gravidade, confianca, representante,
                    membros, fotos, respondido, decisao, representante, null);
        }
    }

    public record LimpezaPendente(
            Long ambienteId,
            String ambienteNome,
            List<ElementoInspecao> elementos,
            List<MembroApontamento> membros
    ) {}

    public record Consolidacao(
            List<Apontamento> apontamentos,
            List<LimpezaPendente> limpezaPendente
    ) {}

    private record ItemAchado(
            Long ambienteId,
            String ambienteNome,
            ElementoInspecao elemento,
            TipoDefeito defeito,
            AnaliseVistoria.GravidadeAchado gravidade,
            AnaliseVistoria.ConfiancaAchado confianca,
            boolean temAreaMarcada,
            CategoriaEvidencia categoriaFoto,
            long imagemId,
            int indice,
            AnaliseVistoria.AchadoIa achado
    ) {
        MembroApontamento toMembro() {
            return new MembroApontamento(imagemId, indice);
        }
    }

    public Consolidacao consolidar(AnaliseVistoria analise, List<AmbienteInfo> ambientes, List<RevisaoAchado> manifestacoes) {
        if (analise == null || analise.imagens() == null || analise.imagens().isEmpty()) {
            return new Consolidacao(List.of(), List.of());
        }

        List<AmbienteInfo> listaAmbientes = ambientes != null ? ambientes : List.of();
        Map<Long, Integer> ordemAmbientes = new HashMap<>();
        Map<Long, String> nomesAmbientes = new HashMap<>();
        for (int i = 0; i < listaAmbientes.size(); i++) {
            AmbienteInfo amb = listaAmbientes.get(i);
            if (amb.id() != null) {
                ordemAmbientes.put(amb.id(), amb.ordem());
                nomesAmbientes.put(amb.id(), amb.nome());
            }
        }

        List<RevisaoAchado> reviews = manifestacoes != null ? manifestacoes : List.of();

        // 1. Extrair todos os achados em ordem
        List<ItemAchado> todosAchados = new ArrayList<>();
        for (AnaliseVistoria.ImagemAnalise imagem : analise.imagens()) {
            Long ambId = imagem.ambiente() != null ? imagem.ambiente().id() : null;
            String ambNome = imagem.ambiente() != null ? imagem.ambiente().nome() : null;
            if (ambNome == null && ambId != null) {
                ambNome = nomesAmbientes.get(ambId);
            }
            if (ambNome == null) {
                ambNome = "Ambiente";
            }
            CategoriaEvidencia catFoto = imagem.ambiente() != null ? imagem.ambiente().categoria() : null;

            if (imagem.achados() != null) {
                for (AnaliseVistoria.AchadoIa achado : imagem.achados()) {
                    ElementoInspecao elemento = ElementoInspecao.inferir(achado.elementCode(), achado.area(), achado.descricao());
                    TipoDefeito defeito = TipoDefeito.inferir(achado.defectCode(), achado.categoriaCodigo(), achado.descricao());

                    AnaliseVistoria.GravidadeAchado gravidade = achado.gravidadeNormalizada();
                    if (gravidade == null && achado.gravidade() != null) {
                        try {
                            gravidade = AnaliseVistoria.GravidadeAchado.valueOf(achado.gravidade().toUpperCase(Locale.ROOT));
                        } catch (Exception ignored) {}
                    }
                    if (gravidade == null) {
                        gravidade = AnaliseVistoria.GravidadeAchado.BAIXA;
                    }

                    AnaliseVistoria.ConfiancaAchado confianca = achado.confiancaNormalizada();
                    if (confianca == null && achado.confianca() != null) {
                        try {
                            confianca = AnaliseVistoria.ConfiancaAchado.valueOf(achado.confianca().toUpperCase(Locale.ROOT));
                        } catch (Exception ignored) {}
                    }
                    if (confianca == null) {
                        confianca = AnaliseVistoria.ConfiancaAchado.BAIXA;
                    }

                    boolean temArea = achado.areaMarcada() != null;
                    long imgId = imagem.imagemId() != null ? imagem.imagemId() : 0L;

                    todosAchados.add(new ItemAchado(
                            ambId, ambNome, elemento, defeito,
                            gravidade, confianca, temArea, catFoto,
                            imgId, achado.indice(), achado
                    ));
                }
            }
        }

        // 2. Vínculos explícitos de complemento: só a comparação que reforça o indício, na mesma região,
        // une achados do detalhe ao ponto de origem. Fotos de detalhe nunca se agrupam por heurística.
        List<AnaliseVistoria.ComplementoAnalise> complementos =
                analise.complementos() != null ? analise.complementos() : List.of();
        Set<Long> fotosDeDetalhe = complementos.stream()
                .map(AnaliseVistoria.ComplementoAnalise::imagemDetalheId)
                .collect(Collectors.toCollection(HashSet::new));
        Map<MembroApontamento, MembroApontamento> origemDoRelacionado = new HashMap<>();
        for (AnaliseVistoria.ComplementoAnalise complemento : complementos) {
            if (reforcaNaMesmaRegiao(complemento)) {
                MembroApontamento origem = new MembroApontamento(
                        complemento.origem().imagemId(), complemento.origem().indiceAchado());
                for (Integer indice : complemento.indicesAchadosRelacionados()) {
                    origemDoRelacionado.putIfAbsent(
                            new MembroApontamento(complemento.imagemDetalheId(), indice), origem);
                }
            }
        }

        // 3. Separar sujeira (LimpezaPendente) e agrupar apontamentos
        Map<Long, List<ItemAchado>> sujeiraPorAmbiente = new LinkedHashMap<>();
        Map<String, List<ItemAchado>> gruposApontamentos = new LinkedHashMap<>();
        Map<MembroApontamento, String> grupoDoMembro = new HashMap<>();
        List<ItemAchado> relacionadosPendentes = new ArrayList<>();

        int sequencialSozinho = 0;
        for (ItemAchado item : todosAchados) {
            if (item.defeito() == TipoDefeito.SUJEIRA) {
                sujeiraPorAmbiente.computeIfAbsent(item.ambienteId(), k -> new ArrayList<>()).add(item);
                continue;
            }

            boolean detalheDeComplemento = fotosDeDetalhe.contains(item.imagemId());
            if (detalheDeComplemento && origemDoRelacionado.containsKey(item.toMembro())) {
                relacionadosPendentes.add(item);
                continue;
            }
            if (detalheDeComplemento || item.elemento() == ElementoInspecao.OUTRO || item.defeito() == TipoDefeito.OUTRO) {
                String chaveSozinho = "sozinho-" + (++sequencialSozinho);
                gruposApontamentos.put(chaveSozinho, new ArrayList<>(List.of(item)));
                grupoDoMembro.put(item.toMembro(), chaveSozinho);
                continue;
            }

            String localizacao = item.achado().localizacao() == null ? "" : item.achado().localizacao()
                    .strip().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
            String chave = item.ambienteId() + "|" + item.elemento().name() + "|" + item.defeito().name()
                    + "|" + localizacao;
            gruposApontamentos.computeIfAbsent(chave, k -> new ArrayList<>()).add(item);
            grupoDoMembro.put(item.toMembro(), chave);
        }
        for (ItemAchado relacionado : relacionadosPendentes) {
            String chaveOrigem = grupoDoMembro.get(origemDoRelacionado.get(relacionado.toMembro()));
            if (chaveOrigem == null) {
                chaveOrigem = "sozinho-" + (++sequencialSozinho);
                gruposApontamentos.put(chaveOrigem, new ArrayList<>());
            }
            gruposApontamentos.get(chaveOrigem).add(relacionado);
            grupoDoMembro.put(relacionado.toMembro(), chaveOrigem);
        }

        // 4. Montar Apontamentos consolidados
        List<Apontamento> listaApontamentos = new ArrayList<>();
        for (List<ItemAchado> membros : gruposApontamentos.values()) {
            ItemAchado representante = elegerRepresentante(membros);

            // Nunca combinar máximos independentes: isso inventaria ALTA/ALTA
            // a partir de evidências ALTA/BAIXA e BAIXA/ALTA.

            List<MembroApontamento> membrosList = membros.stream()
                    .map(ItemAchado::toMembro)
                    .toList();

            List<AnaliseVistoria.ComplementoAnalise> doPonto = complementos.stream()
                    .filter(c -> membrosList.contains(new MembroApontamento(c.origem().imagemId(), c.origem().indiceAchado())))
                    .toList();
            UUID complementoAtualId = doPonto.stream()
                    .filter(c -> !c.dispensado())
                    .reduce((anterior, posterior) -> posterior)
                    .map(AnaliseVistoria.ComplementoAnalise::complementoId)
                    .orElse(null);

            // Fotos do ponto: as dos membros e todo detalhe enviado para esclarecê-lo, mesmo sem sustentar o indício.
            LinkedHashSet<Long> fotos = new LinkedHashSet<>();
            membros.forEach(m -> fotos.add(m.imagemId()));
            doPonto.forEach(c -> fotos.add(c.imagemDetalheId()));
            List<Long> fotosDistintas = List.copyOf(fotos);

            MembroApontamento origemComplemento = origemCanonica(membrosList, doPonto, fotosDeDetalhe);

            boolean respondido = membrosList.stream().allMatch(m ->
                    reviews.stream().anyMatch(r -> r.matches(m.imagemId(), m.indiceAchado())
                            && (complementoAtualId == null || complementoAtualId.equals(r.complementoId()))));

            // Decisão mais recente pelo revisadoEm
            String decisao = reviews.stream()
                    .filter(r -> membrosList.stream().anyMatch(m -> r.matches(m.imagemId(), m.indiceAchado())))
                    .filter(r -> r.decisao() != null)
                    .sorted(Comparator.comparing(RevisaoAchado::revisadoEm, Comparator.nullsFirst(Comparator.naturalOrder())).reversed())
                    .map(r -> r.decisao().name())
                    .findFirst()
                    .orElse(null);

            String id = "a-" + representante.imagemId() + "-" + representante.indice();
            String titulo = representante.elemento().rotulo() + " · " + representante.defeito().rotulo().toLowerCase(Locale.ROOT);

            listaApontamentos.add(new Apontamento(
                    id,
                    representante.ambienteId(),
                    representante.ambienteNome(),
                    representante.elemento(),
                    representante.defeito(),
                    titulo,
                    representante.gravidade(),
                    representante.confianca(),
                    representante.toMembro(),
                    membrosList,
                    fotosDistintas,
                    respondido,
                    decisao,
                    origemComplemento,
                    complementoAtualId
            ));
        }

        // 5. Ordenar Apontamentos:
        // Ordem do ambiente no roteiro -> Gravidade decrescente -> Representante
        Comparator<Apontamento> compApontamento = Comparator
                .comparing((Apontamento a) -> ordemAmbientes.getOrDefault(a.ambienteId(), Integer.MAX_VALUE))
                .thenComparing(Apontamento::gravidade, Comparator.reverseOrder())
                .thenComparing(a -> a.representante().imagemId())
                .thenComparing(a -> a.representante().indiceAchado());

        listaApontamentos.sort(compApontamento);

        // 6. Montar LimpezaPendente
        List<LimpezaPendente> listaLimpeza = new ArrayList<>();
        for (Map.Entry<Long, List<ItemAchado>> entry : sujeiraPorAmbiente.entrySet()) {
            Long ambId = entry.getKey();
            List<ItemAchado> itens = entry.getValue();
            String ambNome = itens.getFirst().ambienteNome();

            List<ElementoInspecao> elementos = itens.stream()
                    .map(ItemAchado::elemento)
                    .distinct()
                    .toList();

            List<MembroApontamento> membrosSujeira = itens.stream()
                    .map(ItemAchado::toMembro)
                    .toList();

            listaLimpeza.add(new LimpezaPendente(ambId, ambNome, elementos, membrosSujeira));
        }

        listaLimpeza.sort(Comparator.comparing((LimpezaPendente l) -> ordemAmbientes.getOrDefault(l.ambienteId(), Integer.MAX_VALUE)));

        return new Consolidacao(List.copyOf(listaApontamentos), List.copyOf(listaLimpeza));
    }

    private boolean reforcaNaMesmaRegiao(AnaliseVistoria.ComplementoAnalise complemento) {
        return !complemento.dispensado()
                && complemento.resultado() == br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacao.REFORCA_INDICIO
                && complemento.correspondencia() == br.com.vistoriapredial.vistoria.application.ia.CorrespondenciaRegiao.MESMA_REGIAO;
    }

    /**
     * Origem usada para pedir ou registrar complemento. Nunca é o representante (que muda com
     * gravidade/confiança): vale a origem já registrada pelo primeiro vínculo ou, sem vínculo,
     * o menor membro original (fora de fotos de detalhe de complemento).
     */
    private MembroApontamento origemCanonica(
            List<MembroApontamento> membros,
            List<AnaliseVistoria.ComplementoAnalise> doPonto,
            Set<Long> fotosDeDetalhe) {
        if (!doPonto.isEmpty()) {
            AnaliseVistoria.ComplementoAnalise primeiro = doPonto.getFirst();
            return new MembroApontamento(primeiro.origem().imagemId(), primeiro.origem().indiceAchado());
        }
        Comparator<MembroApontamento> ordem = Comparator.comparingLong(MembroApontamento::imagemId)
                .thenComparingInt(MembroApontamento::indiceAchado);
        return membros.stream()
                .filter(m -> !fotosDeDetalhe.contains(m.imagemId()))
                .min(ordem)
                .orElseGet(() -> membros.stream().min(ordem).orElseThrow());
    }

    private ItemAchado elegerRepresentante(List<ItemAchado> membros) {
        if (membros.size() == 1) {
            return membros.getFirst();
        }

        return membros.stream().min((a, b) -> {
            // 1. Maior gravidade
            int cGrav = b.gravidade().compareTo(a.gravidade());
            if (cGrav != 0) return cGrav;

            // 2. Maior confiança
            int cConf = b.confianca().compareTo(a.confianca());
            if (cConf != 0) return cConf;

            // 3. Tem areaMarcada
            int cArea = Boolean.compare(b.temAreaMarcada(), a.temAreaMarcada());
            if (cArea != 0) return cArea;

            // 4. Categoria DETALHE antes de VISAO_GERAL
            int pA = pesoCategoria(a.categoriaFoto());
            int pB = pesoCategoria(b.categoriaFoto());
            if (pA != pB) return Integer.compare(pB, pA);

            // 5. Menor imagemId
            int cImg = Long.compare(a.imagemId(), b.imagemId());
            if (cImg != 0) return cImg;

            // 6. Menor índice
            return Integer.compare(a.indice(), b.indice());
        }).orElseThrow();
    }

    private int pesoCategoria(CategoriaEvidencia cat) {
        if (cat == CategoriaEvidencia.DETALHE) return 2;
        if (cat == CategoriaEvidencia.VISAO_GERAL) return 1;
        return 0;
    }
}
