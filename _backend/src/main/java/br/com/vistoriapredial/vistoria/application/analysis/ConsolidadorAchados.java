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
            String decisao
    ) {}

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

        // 2. Separar sujeira (LimpezaPendente) e agrupar apontamentos
        Map<Long, List<ItemAchado>> sujeiraPorAmbiente = new LinkedHashMap<>();
        Map<String, List<ItemAchado>> gruposApontamentos = new LinkedHashMap<>();

        int sequencialSozinho = 0;
        for (ItemAchado item : todosAchados) {
            if (item.defeito() == TipoDefeito.SUJEIRA) {
                sujeiraPorAmbiente.computeIfAbsent(item.ambienteId(), k -> new ArrayList<>()).add(item);
                continue;
            }

            if (item.elemento() == ElementoInspecao.OUTRO || item.defeito() == TipoDefeito.OUTRO) {
                gruposApontamentos.put("sozinho-" + (++sequencialSozinho), List.of(item));
                continue;
            }

            String chave = item.ambienteId() + "|" + item.elemento().name() + "|" + item.defeito().name();
            gruposApontamentos.computeIfAbsent(chave, k -> new ArrayList<>()).add(item);
        }

        // 3. Montar Apontamentos consolidados
        List<Apontamento> listaApontamentos = new ArrayList<>();
        for (List<ItemAchado> membros : gruposApontamentos.values()) {
            ItemAchado representante = elegerRepresentante(membros);

            AnaliseVistoria.GravidadeAchado maiorGravidade = membros.stream()
                    .map(ItemAchado::gravidade)
                    .max(Comparator.naturalOrder())
                    .orElse(AnaliseVistoria.GravidadeAchado.BAIXA);

            AnaliseVistoria.ConfiancaAchado maiorConfianca = membros.stream()
                    .map(ItemAchado::confianca)
                    .max(Comparator.naturalOrder())
                    .orElse(AnaliseVistoria.ConfiancaAchado.BAIXA);

            List<MembroApontamento> membrosList = membros.stream()
                    .map(ItemAchado::toMembro)
                    .toList();

            List<Long> fotosDistintas = membros.stream()
                    .map(ItemAchado::imagemId)
                    .distinct()
                    .toList();

            boolean respondido = membrosList.stream().allMatch(m ->
                    reviews.stream().anyMatch(r -> r.matches(m.imagemId(), m.indiceAchado())));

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
                    maiorGravidade,
                    maiorConfianca,
                    representante.toMembro(),
                    membrosList,
                    fotosDistintas,
                    respondido,
                    decisao
            ));
        }

        // 4. Ordenar Apontamentos:
        // Ordem do ambiente no roteiro -> Gravidade decrescente -> Representante
        Comparator<Apontamento> compApontamento = Comparator
                .comparing((Apontamento a) -> ordemAmbientes.getOrDefault(a.ambienteId(), Integer.MAX_VALUE))
                .thenComparing(Apontamento::gravidade, Comparator.reverseOrder())
                .thenComparing(a -> a.representante().imagemId())
                .thenComparing(a -> a.representante().indiceAchado());

        listaApontamentos.sort(compApontamento);

        // 5. Montar LimpezaPendente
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
