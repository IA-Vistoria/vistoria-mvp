package br.com.vistoriapredial.vistoria.application.report;

import br.com.vistoriapredial.vistoria.application.analysis.AnaliseVistoria;
import br.com.vistoriapredial.vistoria.application.ia.CorrespondenciaRegiao;
import br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacao;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchado;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.web.AmbienteVistoriaResponseDto;
import br.com.vistoriapredial.vistoria.web.ApontamentoResponseDto;
import br.com.vistoriapredial.vistoria.web.ImagemVistoriaResponseDto;
import br.com.vistoriapredial.vistoria.web.VistoriaResponseDto;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * Identificadores e leituras do relatório, sem HTML: fotos F01… e apontamentos
 * A01… determinísticos, cobertura por cômodo e leitura das decisões humanas.
 * A regra de "não avaliado" é a mesma do frontend (texto exato da opção
 * controlada), sem reinterpretar prosa livre.
 */
final class RastreabilidadeRelatorio {

    static final String CONTEXTO_NAO_AVALIAR = "Não consigo avaliar agora no local.";

    enum LeituraDecisao { CONFIRMADO, CONTESTADO, NAO_AVALIADO, CONTEXTO, PENDENTE }

    enum SituacaoCobertura { SEM_FOTOS, SEM_ANALISE, SUFICIENTE, INSUFICIENTE, QUALIDADE_DESCONHECIDA }

    record CoberturaAmbiente(AmbienteVistoriaResponseDto ambiente, int fotos, SituacaoCobertura situacao,
                             List<String> dispensados) {
    }

    private final List<ImagemVistoriaResponseDto> fotosOrdenadas;
    private final Map<Long, String> idsFotos = new LinkedHashMap<>();
    private final Map<String, String> idsApontamentos = new LinkedHashMap<>();
    private final List<ApontamentoResponseDto> apontamentosOrdenados;
    private final List<CoberturaAmbiente> cobertura;
    private final VistoriaResponseDto vistoria;

    private RastreabilidadeRelatorio(VistoriaResponseDto vistoria) {
        this.vistoria = vistoria;
        Map<Long, Integer> ordemAmbiente = new LinkedHashMap<>();
        for (int i = 0; i < vistoria.ambientes().size(); i++) {
            ordemAmbiente.put(vistoria.ambientes().get(i).id(), i);
        }
        Comparator<ImagemVistoriaResponseDto> porAmbiente = Comparator.comparing(
                img -> img.ambienteId() == null ? Integer.MAX_VALUE : ordemAmbiente.getOrDefault(img.ambienteId(), Integer.MAX_VALUE));
        fotosOrdenadas = vistoria.imagens().stream()
                .sorted(porAmbiente
                        .thenComparing(ImagemVistoriaResponseDto::dataUpload, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(ImagemVistoriaResponseDto::id))
                .toList();
        for (int i = 0; i < fotosOrdenadas.size(); i++) {
            idsFotos.put(fotosOrdenadas.get(i).id(), String.format("F%02d", i + 1));
        }

        List<ApontamentoResponseDto> apontamentos = vistoria.apontamentos() == null ? List.of() : vistoria.apontamentos();
        apontamentosOrdenados = apontamentos.stream()
                .sorted(Comparator.comparing(ap -> ap.ambienteId() == null ? Integer.MAX_VALUE
                        : ordemAmbiente.getOrDefault(ap.ambienteId(), Integer.MAX_VALUE)))
                .toList();
        for (int i = 0; i < apontamentosOrdenados.size(); i++) {
            idsApontamentos.put(apontamentosOrdenados.get(i).id(), String.format("A%02d", i + 1));
        }

        cobertura = vistoria.ambientes().stream().map(this::coberturaDe).toList();
    }

    static RastreabilidadeRelatorio de(VistoriaResponseDto vistoria) {
        return new RastreabilidadeRelatorio(vistoria);
    }

    List<ImagemVistoriaResponseDto> fotosOrdenadas() {
        return fotosOrdenadas;
    }

    String idFoto(Long imagemId) {
        return idsFotos.getOrDefault(imagemId, "F??");
    }

    String idApontamento(ApontamentoResponseDto apontamento) {
        return idsApontamentos.getOrDefault(apontamento.id(), "A??");
    }

    /** IDs das fotos do apontamento consolidado, na ordem do atlas. */
    List<String> fotosDoApontamento(ApontamentoResponseDto apontamento) {
        List<Long> fotos = apontamento.fotos() == null || apontamento.fotos().isEmpty()
                ? List.of(apontamento.representante().imagemId())
                : apontamento.fotos();
        return fotos.stream().distinct().filter(idsFotos::containsKey).map(idsFotos::get).sorted().toList();
    }

    /** Apontamentos que citam a foto, para a legenda do atlas. */
    List<String> apontamentosDaFoto(Long imagemId) {
        return apontamentosOrdenados.stream()
                .filter(ap -> (ap.fotos() != null && ap.fotos().contains(imagemId))
                        || Objects.equals(ap.representante().imagemId(), imagemId))
                .map(this::idApontamento)
                .toList();
    }

    /** Nota de qualidade para a legenda do atlas; nula quando a foto foi suficiente. */
    String qualidadeDaFoto(Long imagemId) {
        if (vistoria.analiseIa() == null) return "sem análise";
        for (AnaliseVistoria.ImagemAnalise img : vistoria.analiseIa().imagens()) {
            if (!Objects.equals(img.imagemId(), imagemId)) continue;
            AnaliseVistoria.QualidadeEvidencia nivel = nivel(img);
            if (nivel == AnaliseVistoria.QualidadeEvidencia.SUFICIENTE) return null;
            return nivel == AnaliseVistoria.QualidadeEvidencia.INSUFICIENTE ? "evidência insuficiente" : "qualidade não informada";
        }
        return "sem análise";
    }

    List<CoberturaAmbiente> cobertura() {
        return cobertura;
    }

    LeituraDecisao leitura(ApontamentoResponseDto apontamento) {
        Optional<RevisaoAchado> manifestacao = vistoria.manifestacoes().stream()
                .filter(m -> apontamento.membros().stream().anyMatch(mb -> m.matches(mb.imagemId(), mb.indiceAchado())))
                .findFirst();
        String decisao = manifestacao.map(m -> m.decisao().name()).orElse(apontamento.decisao());
        return classificar(decisao, manifestacao.map(RevisaoAchado::contexto).orElse(null));
    }

    static LeituraDecisao classificar(String decisao, String contexto) {
        if (decisao == null || decisao.isBlank()) return LeituraDecisao.PENDENTE;
        return switch (decisao) {
            case "CONCORDO", "CONFIRMADO", "CORRIGIDO" -> LeituraDecisao.CONFIRMADO;
            case "CONTESTO", "REJEITADO" -> LeituraDecisao.CONTESTADO;
            default -> contexto != null && CONTEXTO_NAO_AVALIAR.equals(contexto.strip())
                    ? LeituraDecisao.NAO_AVALIADO
                    : LeituraDecisao.CONTEXTO;
        };
    }

    List<ApontamentoResponseDto> apontamentosOrdenados() {
        return apontamentosOrdenados;
    }

    private CoberturaAmbiente coberturaDe(AmbienteVistoriaResponseDto ambiente) {
        List<ImagemVistoriaResponseDto> fotos = vistoria.imagens().stream()
                .filter(img -> ambiente.id().equals(img.ambienteId()))
                .toList();
        List<String> dispensados = ambiente.elementosDispensados() == null ? List.of()
                : ambiente.elementosDispensados().stream().map(RastreabilidadeRelatorio::rotuloElemento).toList();
        if (fotos.isEmpty()) {
            return new CoberturaAmbiente(ambiente, 0, SituacaoCobertura.SEM_FOTOS, dispensados);
        }
        List<AnaliseVistoria.ImagemAnalise> analisadas = vistoria.analiseIa() == null ? List.of()
                : vistoria.analiseIa().imagens().stream()
                        .filter(img -> fotos.stream().anyMatch(f -> f.id().equals(img.imagemId())))
                        .toList();
        SituacaoCobertura situacao;
        if (analisadas.isEmpty()) {
            situacao = SituacaoCobertura.SEM_ANALISE;
        } else if (analisadas.stream().anyMatch(img -> nivel(img) == AnaliseVistoria.QualidadeEvidencia.SUFICIENTE)) {
            situacao = SituacaoCobertura.SUFICIENTE;
        } else if (analisadas.stream().anyMatch(img -> nivel(img) == AnaliseVistoria.QualidadeEvidencia.INSUFICIENTE)) {
            situacao = SituacaoCobertura.INSUFICIENTE;
        } else {
            situacao = SituacaoCobertura.QUALIDADE_DESCONHECIDA;
        }
        return new CoberturaAmbiente(ambiente, fotos.size(), situacao, dispensados);
    }

    static AnaliseVistoria.QualidadeEvidencia nivel(AnaliseVistoria.ImagemAnalise imagem) {
        if (imagem.qualidade() == null) return null;
        if (imagem.qualidade().nivel() != null) return imagem.qualidade().nivel();
        // Análise v1 só informa "utilizavel".
        if (Boolean.FALSE.equals(imagem.qualidade().utilizavel())) return AnaliseVistoria.QualidadeEvidencia.INSUFICIENTE;
        return null;
    }

    private static String rotuloElemento(String codigo) {
        try {
            return ElementoInspecao.valueOf(codigo).rotulo();
        } catch (IllegalArgumentException e) {
            return codigo;
        }
    }

    /**
     * O que torna o relatório parcial. Mesma regra de RevisaoFinalDialog/ChecklistScreen (frontend), para o
     * documento dizer o que a pessoa foi avisada ao gerar o relatório. Item marcado como inexistente não conta.
     */
    record Parcialidade(long ambientesComLacuna, int ambientesTotal, long naoAvaliados,
                        long esclarecimentosSemConclusao, long pontosSemEsclarecimento) {
        boolean parcial() {
            return ambientesComLacuna > 0 || naoAvaliados > 0
                    || esclarecimentosSemConclusao > 0 || pontosSemEsclarecimento > 0;
        }
    }

    Parcialidade parcialidade() {
        // Lacuna: ambiente sem foto, ou sem apontamento e sem pendência de limpeza e sem evidência suficiente.
        long ambientesComLacuna = cobertura.stream().filter(c -> {
            Long id = c.ambiente().id();
            boolean temApontamento = apontamentosOrdenados.stream().anyMatch(ap -> id.equals(ap.ambienteId()));
            boolean temLimpeza = vistoria.limpezaPendente() != null
                    && vistoria.limpezaPendente().stream().anyMatch(l -> id.equals(l.ambienteId()));
            return c.situacao() == SituacaoCobertura.SEM_FOTOS
                    || (!temApontamento && !temLimpeza && c.situacao() != SituacaoCobertura.SUFICIENTE);
        }).count();

        // Só o esclarecimento mais recente de cada ponto conta (como resumoEsclarecimentos, no frontend).
        Map<String, AnaliseVistoria.ComplementoAnalise> ultimoPorPonto = new LinkedHashMap<>();
        if (vistoria.analiseIa() != null) {
            for (AnaliseVistoria.ComplementoAnalise c : vistoria.analiseIa().complementos()) {
                ultimoPorPonto.put(c.origem().imagemId() + ":" + c.origem().indiceAchado(), c);
            }
        }
        long semConclusao = 0;
        long dispensados = 0;
        for (AnaliseVistoria.ComplementoAnalise c : ultimoPorPonto.values()) {
            if (c.dispensado()) {
                dispensados++;
            } else if (c.resultado() == ResultadoComparacao.INCONCLUSIVO
                    || (c.correspondencia() != null && c.correspondencia() != CorrespondenciaRegiao.MESMA_REGIAO)) {
                semConclusao++;
            }
        }
        return new Parcialidade(ambientesComLacuna, cobertura.size(),
                contagemLeituras().get(LeituraDecisao.NAO_AVALIADO), semConclusao, dispensados);
    }

    /** Contagem de leituras para o resumo de respostas. */
    Map<LeituraDecisao, Long> contagemLeituras() {
        Map<LeituraDecisao, Long> contagem = new LinkedHashMap<>();
        for (LeituraDecisao leitura : LeituraDecisao.values()) contagem.put(leitura, 0L);
        apontamentosOrdenados.forEach(ap -> contagem.merge(leitura(ap), 1L, Long::sum));
        return contagem;
    }
}
