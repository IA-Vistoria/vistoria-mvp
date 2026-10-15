package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.application.ia.CorrespondenciaRegiao;
import br.com.vistoriapredial.vistoria.application.ia.ResultadoComparacao;
import br.com.vistoriapredial.vistoria.application.review.DecisaoRevisao;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchado;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.domain.TipoDefeito;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** C06: vínculo explícito entre original e detalhe, origem canônica estável e ciência da comparação atual. */
class ConsolidadorComplementoTest {

    private static final UUID COMPLEMENTO = UUID.fromString("00000000-0000-0000-0000-0000000000c1");
    private static final ReferenciaAchado ORIGEM = new ReferenciaAchado(10L, 0, "a".repeat(64));
    private final ConsolidadorAchados consolidador = new ConsolidadorAchados();
    private final List<ConsolidadorAchados.AmbienteInfo> ambientes = List.of(new ConsolidadorAchados.AmbienteInfo(1L, "Sala", 0));

    private AnaliseVistoria.AchadoIa achado(int indice, String defeito, String localizacao,
            AnaliseVistoria.GravidadeAchado gravidade, AnaliseVistoria.ConfiancaAchado confianca) {
        return new AnaliseVistoria.AchadoIa(indice, "Critério", "parede", "tipo", "Descrição " + defeito, "evidência", "impacto",
                gravidade.name(), gravidade, confianca.name(), confianca, "recomendação", localizacao, null, null,
                null, null, List.of(), "PAREDES", defeito);
    }

    private AnaliseVistoria.ImagemAnalise imagem(long id, CategoriaEvidencia categoria, List<AnaliseVistoria.AchadoIa> achados) {
        return new AnaliseVistoria.ImagemAnalise(id, "uploads/" + id + ".png", "ana", 
                new AnaliseVistoria.AmbienteImagem(1L, "Sala", categoria), "Resumo", List.of(), null,
                new AnaliseVistoria.QualidadeImagem(AnaliseVistoria.QualidadeEvidencia.SUFICIENTE, List.of()), achados);
    }

    private AnaliseVistoria.ComplementoAnalise complemento(ResultadoComparacao resultado, CorrespondenciaRegiao correspondencia,
            List<Integer> relacionados, boolean dispensado) {
        return new AnaliseVistoria.ComplementoAnalise(COMPLEMENTO, ORIGEM, 11L, dispensado,
                dispensado ? null : correspondencia, dispensado ? null : resultado, relacionados, List.of(),
                "modelo", "cmp-v1", "{\"version\":1,\"revisoes\":[]}");
    }

    private AnaliseVistoria analise(List<AnaliseVistoria.AchadoIa> achadosDetalhe, AnaliseVistoria.ComplementoAnalise complemento) {
        var original = imagem(10L, CategoriaEvidencia.VISAO_GERAL, List.of(
                achado(0, "TRINCA_FISSURA", "parede norte", AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.ALTA),
                achado(1, "UMIDADE_MOFO", "parede norte", AnaliseVistoria.GravidadeAchado.BAIXA, AnaliseVistoria.ConfiancaAchado.BAIXA)));
        var detalhe = imagem(11L, CategoriaEvidencia.DETALHE, achadosDetalhe);
        return new AnaliseVistoria(3, null, List.of(original, detalhe), List.of(), null, null, List.of(complemento));
    }

    private List<AnaliseVistoria.AchadoIa> detalheComFissuraEMofo() {
        return List.of(
                achado(0, "TRINCA_FISSURA", "parede norte", AnaliseVistoria.GravidadeAchado.ALTA, AnaliseVistoria.ConfiancaAchado.ALTA),
                achado(1, "UMIDADE_MOFO", "parede norte", AnaliseVistoria.GravidadeAchado.BAIXA, AnaliseVistoria.ConfiancaAchado.BAIXA));
    }

    private ConsolidadorAchados.Apontamento fissura(ConsolidadorAchados.Consolidacao c) {
        return c.apontamentos().stream().filter(a -> a.defeito() == TipoDefeito.TRINCA_FISSURA)
                .filter(a -> a.membros().contains(new ConsolidadorAchados.MembroApontamento(10L, 0)))
                .findFirst().orElseThrow();
    }

    @Test
    void indicesRelacionadosJuntamEOutrosDefeitosDaParedeNaoSeFundem() {
        var analise = analise(detalheComFissuraEMofo(),
                complemento(ResultadoComparacao.REFORCA_INDICIO, CorrespondenciaRegiao.MESMA_REGIAO, List.of(0), false));

        var consolidacao = consolidador.consolidar(analise, ambientes, List.of());

        var fissura = fissura(consolidacao);
        assertThat(fissura.membros()).containsExactlyInAnyOrder(
                new ConsolidadorAchados.MembroApontamento(10L, 0), new ConsolidadorAchados.MembroApontamento(11L, 0));
        assertThat(fissura.fotos()).containsExactlyInAnyOrder(10L, 11L);
        // dois defeitos de umidade na mesma parede continuam separados: só o vínculo explícito une achados
        var mofos = consolidacao.apontamentos().stream().filter(a -> a.defeito() == TipoDefeito.UMIDADE_MOFO).toList();
        assertThat(mofos).hasSize(2);
        assertThat(mofos).allSatisfy(a -> assertThat(a.membros()).hasSize(1));
    }

    @Test
    void origemCanonicaNaoMudaQuandoORepresentanteMuda() {
        var semComplemento = new AnaliseVistoria(2, null, List.of(
                imagem(10L, CategoriaEvidencia.VISAO_GERAL, List.of(
                        achado(0, "TRINCA_FISSURA", "parede norte", AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.ALTA))),
                imagem(11L, CategoriaEvidencia.DETALHE, List.of())), List.of(), null, null);
        var antes = fissura(consolidador.consolidar(semComplemento, ambientes, List.of()));
        var depois = fissura(consolidador.consolidar(analise(detalheComFissuraEMofo(),
                complemento(ResultadoComparacao.REFORCA_INDICIO, CorrespondenciaRegiao.MESMA_REGIAO, List.of(0), false)),
                ambientes, List.of()));

        assertThat(antes.representante().imagemId()).isEqualTo(10L);
        assertThat(depois.representante().imagemId()).isEqualTo(11L); // gravidade maior no detalhe
        assertThat(depois.origemComplemento()).isEqualTo(antes.origemComplemento())
                .isEqualTo(new ConsolidadorAchados.MembroApontamento(10L, 0));
    }

    @Test
    void zeroAchadosNoDetalheMantemASuspeitaOriginalEAnexaAFoto() {
        var analise = analise(List.of(),
                complemento(ResultadoComparacao.NAO_SUSTENTA_INDICIO, CorrespondenciaRegiao.MESMA_REGIAO, List.of(), false));

        var fissura = fissura(consolidador.consolidar(analise, ambientes, List.of()));

        assertThat(fissura.membros()).containsExactly(new ConsolidadorAchados.MembroApontamento(10L, 0));
        assertThat(fissura.fotos()).containsExactlyInAnyOrder(10L, 11L);
        assertThat(fissura.complementoAtualId()).isEqualTo(COMPLEMENTO);
        assertThat(fissura.respondido()).isFalse();
    }

    @Test
    void outraRegiaoOuInconclusivoPreservaAFotoSemFundirAchados() {
        var analise = analise(detalheComFissuraEMofo(),
                complemento(ResultadoComparacao.INCONCLUSIVO, CorrespondenciaRegiao.OUTRA_REGIAO, List.of(), false));

        var consolidacao = consolidador.consolidar(analise, ambientes, List.of());

        var fissura = fissura(consolidacao);
        assertThat(fissura.membros()).containsExactly(new ConsolidadorAchados.MembroApontamento(10L, 0));
        assertThat(fissura.fotos()).containsExactlyInAnyOrder(10L, 11L);
        // o achado de fissura do detalhe, mesmo com a mesma chave, não é fundido: vira ponto próprio
        assertThat(consolidacao.apontamentos().stream()
                .filter(a -> a.membros().contains(new ConsolidadorAchados.MembroApontamento(11L, 0))).toList())
                .hasSize(1).allSatisfy(a -> assertThat(a.membros()).hasSize(1));
    }

    @Test
    void novaComparacaoMarcaNaoRespondidoAteACienciaDaComparacaoAtual() {
        var analise = analise(detalheComFissuraEMofo(),
                complemento(ResultadoComparacao.REFORCA_INDICIO, CorrespondenciaRegiao.MESMA_REGIAO, List.of(0), false));
        Instant t = Instant.parse("2026-10-14T10:00:00Z");
        var respostaAntiga = new RevisaoAchado(10L, 0, DecisaoRevisao.CONCORDO, null, null, t, null);
        var respostaAntigaDetalhe = new RevisaoAchado(11L, 0, DecisaoRevisao.CONCORDO, null, null, t, null);

        assertThat(fissura(consolidador.consolidar(analise, ambientes, List.of(respostaAntiga, respostaAntigaDetalhe)))
                .respondido()).isFalse();

        var atuais = List.of(
                new RevisaoAchado(10L, 0, DecisaoRevisao.CONTESTO, "Sombra", null, t, COMPLEMENTO),
                new RevisaoAchado(11L, 0, DecisaoRevisao.CONTESTO, "Sombra", null, t, COMPLEMENTO));
        var respondido = fissura(consolidador.consolidar(analise, ambientes, atuais));
        assertThat(respondido.respondido()).isTrue();
        assertThat(respondido.decisao()).isEqualTo("CONTESTO");

        // ciência de apenas um membro não basta
        var parcial = fissura(consolidador.consolidar(analise, ambientes, List.of(atuais.get(0), respostaAntigaDetalhe)));
        assertThat(parcial.respondido()).isFalse();
    }

    @Test
    void dispensaTecnicaAnexaAFotoMasNaoExigeCienciaNemVirouComparacaoAtual() {
        var analise = analise(List.of(), complemento(null, null, List.of(), true));
        var resposta = new RevisaoAchado(10L, 0, DecisaoRevisao.CONCORDO, null, null, Instant.parse("2026-10-14T10:00:00Z"), null);

        var fissura = fissura(consolidador.consolidar(analise, ambientes, List.of(resposta)));

        assertThat(fissura.fotos()).containsExactlyInAnyOrder(10L, 11L);
        assertThat(fissura.complementoAtualId()).isNull();
        assertThat(fissura.respondido()).isTrue();
        assertThat(fissura.elemento()).isEqualTo(ElementoInspecao.PAREDES);
    }

    @Test
    void semComplementoMantemARegraAtualEOrigemCanonicaEOMenorMembro() {
        var original = imagem(10L, CategoriaEvidencia.VISAO_GERAL, List.of(
                achado(0, "TRINCA_FISSURA", "parede norte", AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.ALTA)));
        var outra = imagem(12L, CategoriaEvidencia.DETALHE, List.of(
                achado(0, "TRINCA_FISSURA", "parede norte", AnaliseVistoria.GravidadeAchado.ALTA, AnaliseVistoria.ConfiancaAchado.ALTA)));

        var consolidacao = consolidador.consolidar(new AnaliseVistoria(2, List.of(original, outra)), ambientes, List.of());

        var ap = consolidacao.apontamentos().getFirst();
        assertThat(ap.membros()).hasSize(2);
        assertThat(ap.representante().imagemId()).isEqualTo(12L);
        assertThat(ap.origemComplemento()).isEqualTo(new ConsolidadorAchados.MembroApontamento(10L, 0));
        assertThat(ap.complementoAtualId()).isNull();
    }
}
