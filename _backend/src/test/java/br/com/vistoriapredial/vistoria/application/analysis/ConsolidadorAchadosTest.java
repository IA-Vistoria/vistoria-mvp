package br.com.vistoriapredial.vistoria.application.analysis;

import br.com.vistoriapredial.vistoria.application.review.DecisaoRevisao;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchado;
import br.com.vistoriapredial.vistoria.domain.CategoriaEvidencia;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.domain.TipoDefeito;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.io.InputStream;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ConsolidadorAchadosTest {

    private final ConsolidadorAchados consolidador = new ConsolidadorAchados();
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void devePassarNaRegressaoComOCasoRealVistoria101() throws Exception {
        InputStream stream = getClass().getResourceAsStream("/fixtures/consolidacao/achados-vistoria-101.json");
        assertThat(stream).isNotNull();
        JsonNode fixture = objectMapper.readTree(stream);

        List<AnaliseVistoria.ImagemAnalise> imagens = new ArrayList<>();
        AnaliseVistoria.AmbienteImagem ambienteQuarto =
                new AnaliseVistoria.AmbienteImagem(1L, "Quarto", CategoriaEvidencia.DETALHE);

        for (JsonNode achadoNode : fixture.path("achados")) {
            long ref = achadoNode.path("ref").longValue();
            String area = achadoNode.path("area").textValue();
            String desc = achadoNode.path("descricao").textValue();
            AnaliseVistoria.GravidadeAchado gravidade =
                    AnaliseVistoria.GravidadeAchado.valueOf(achadoNode.path("gravidade").textValue());
            AnaliseVistoria.ConfiancaAchado confianca =
                    AnaliseVistoria.ConfiancaAchado.valueOf(achadoNode.path("confianca").textValue());

            AnaliseVistoria.AchadoIa achado = new AnaliseVistoria.AchadoIa(
                    0, "Critério", area, "tipo", desc, "evidência", "impacto",
                    gravidade, confianca, "recomendação", "local", null, null, null
            );

            imagens.add(new AnaliseVistoria.ImagemAnalise(
                    ref, "storage/path-" + ref, "ana-" + ref, ambienteQuarto,
                    "Resumo", List.of(), null,
                    new AnaliseVistoria.QualidadeImagem(AnaliseVistoria.QualidadeEvidencia.SUFICIENTE, List.of()),
                    List.of(achado)
            ));
        }

        AnaliseVistoria analise = new AnaliseVistoria(2, imagens);
        List<ConsolidadorAchados.AmbienteInfo> ambientes = List.of(
                new ConsolidadorAchados.AmbienteInfo(1L, "Quarto", 0)
        );

        ConsolidadorAchados.Consolidacao consolidacao =
                consolidador.consolidar(analise, ambientes, List.of());

        // 1. Deve bater com 8 apontamentos
        assertThat(consolidacao.apontamentos()).hasSize(8);

        // Verificar os 8 apontamentos esperados
        JsonNode esperado = fixture.path("esperado");
        JsonNode apontamentosEsperados = esperado.path("apontamentos");

        for (JsonNode apEsp : apontamentosEsperados) {
            ElementoInspecao elEsp = ElementoInspecao.valueOf(apEsp.path("elemento").textValue());
            TipoDefeito defEsp = TipoDefeito.valueOf(apEsp.path("defeito").textValue());
            AnaliseVistoria.GravidadeAchado gravEsp =
                    AnaliseVistoria.GravidadeAchado.valueOf(apEsp.path("gravidade").textValue());
            long repEsp = apEsp.path("representante").longValue();

            List<Long> membrosEsperados = new ArrayList<>();
            for (JsonNode m : apEsp.path("membros")) {
                membrosEsperados.add(m.longValue());
            }

            ConsolidadorAchados.Apontamento apAtual = consolidacao.apontamentos().stream()
                    .filter(a -> a.elemento() == elEsp && a.defeito() == defEsp)
                    .findFirst()
                    .orElseThrow(() -> new AssertionError("Apontamento não encontrado para " + elEsp + " " + defEsp));

            assertThat(apAtual.gravidade()).isEqualTo(gravEsp);
            assertThat(apAtual.representante().imagemId()).isEqualTo(repEsp);
            List<Long> membrosIdsAtuais = apAtual.membros().stream()
                    .map(ConsolidadorAchados.MembroApontamento::imagemId)
                    .toList();
            assertThat(membrosIdsAtuais).containsExactlyElementsOf(membrosEsperados);
        }

        // 2. Limpeza pendente: PISO_RODAPE (1, 2, 5, 11, 13, 20) e PORTA (7, 17)
        assertThat(consolidacao.limpezaPendente()).hasSize(1);
        ConsolidadorAchados.LimpezaPendente limpQuarto = consolidacao.limpezaPendente().getFirst();
        assertThat(limpQuarto.ambienteId()).isEqualTo(1L);
        assertThat(limpQuarto.elementos()).containsExactly(ElementoInspecao.PISO_RODAPE, ElementoInspecao.PORTA);

        List<Long> membrosLimpezaPiso = limpQuarto.membros().stream()
                .filter(m -> List.of(1L, 2L, 5L, 11L, 13L, 20L).contains(m.imagemId()))
                .map(ConsolidadorAchados.MembroApontamento::imagemId)
                .toList();
        assertThat(membrosLimpezaPiso).containsExactly(1L, 2L, 5L, 11L, 13L, 20L);

        List<Long> membrosLimpezaPorta = limpQuarto.membros().stream()
                .filter(m -> List.of(7L, 17L).contains(m.imagemId()))
                .map(ConsolidadorAchados.MembroApontamento::imagemId)
                .toList();
        assertThat(membrosLimpezaPorta).containsExactly(7L, 17L);
    }

    @Test
    void elementoOutroOuDefeitoOutroNaoJuntam() {
        AnaliseVistoria.AmbienteImagem amb =
                new AnaliseVistoria.AmbienteImagem(1L, "Sala", CategoriaEvidencia.VISAO_GERAL);

        AnaliseVistoria.AchadoIa achado1 = new AnaliseVistoria.AchadoIa(
                0, "Critério", "Algo genérico", "tipo", "Dano desconhecido em xpto", null, null,
                AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.MEDIA, null, null, null, null, null
        );
        AnaliseVistoria.AchadoIa achado2 = new AnaliseVistoria.AchadoIa(
                0, "Critério", "Algo genérico", "tipo", "Dano desconhecido em xpto", null, null,
                AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.MEDIA, null, null, null, null, null
        );

        AnaliseVistoria analise = new AnaliseVistoria(2, List.of(
                imagem(10L, amb, achado1),
                imagem(20L, amb, achado2)
        ));

        ConsolidadorAchados.Consolidacao res = consolidador.consolidar(analise, List.of(new ConsolidadorAchados.AmbienteInfo(1L, "Sala", 0)), List.of());
        assertThat(res.apontamentos()).hasSize(2);
        assertThat(res.apontamentos().get(0).membros()).hasSize(1);
        assertThat(res.apontamentos().get(1).membros()).hasSize(1);
    }

    @Test
    void mesmosElementoEDefeitoEmComodosDiferentesNaoJuntam() {
        AnaliseVistoria.AmbienteImagem sala =
                new AnaliseVistoria.AmbienteImagem(1L, "Sala", CategoriaEvidencia.VISAO_GERAL);
        AnaliseVistoria.AmbienteImagem quarto =
                new AnaliseVistoria.AmbienteImagem(2L, "Quarto", CategoriaEvidencia.VISAO_GERAL);

        AnaliseVistoria.AchadoIa trinca = new AnaliseVistoria.AchadoIa(
                0, "Critério", "Parede", "tipo", "Trinca na parede", null, null,
                AnaliseVistoria.GravidadeAchado.ALTA, AnaliseVistoria.ConfiancaAchado.ALTA, null, null, null, null, null
        );

        AnaliseVistoria analise = new AnaliseVistoria(2, List.of(
                imagem(10L, sala, trinca),
                imagem(20L, quarto, trinca)
        ));

        List<ConsolidadorAchados.AmbienteInfo> ambInfos = List.of(
                new ConsolidadorAchados.AmbienteInfo(1L, "Sala", 0),
                new ConsolidadorAchados.AmbienteInfo(2L, "Quarto", 1)
        );

        ConsolidadorAchados.Consolidacao res = consolidador.consolidar(analise, ambInfos, List.of());
        assertThat(res.apontamentos()).hasSize(2);
        assertThat(res.apontamentos().get(0).ambienteId()).isEqualTo(1L);
        assertThat(res.apontamentos().get(1).ambienteId()).isEqualTo(2L);
    }

    @Test
    void deveRespeitarRegrasDeDesempateDoRepresentante() {
        AnaliseVistoria.AmbienteImagem amb =
                new AnaliseVistoria.AmbienteImagem(1L, "Sala", CategoriaEvidencia.VISAO_GERAL);
        AnaliseVistoria.AmbienteImagem ambDetalhe =
                new AnaliseVistoria.AmbienteImagem(1L, "Sala", CategoriaEvidencia.DETALHE);

        // Caso 1: maior gravidade
        AnaliseVistoria.AchadoIa baixa = new AnaliseVistoria.AchadoIa(0, "C", "Porta", "T", "Lasca na porta", null, null,
                AnaliseVistoria.GravidadeAchado.BAIXA, AnaliseVistoria.ConfiancaAchado.ALTA, null, null, null, null, null);
        AnaliseVistoria.AchadoIa alta = new AnaliseVistoria.AchadoIa(0, "C", "Porta", "T", "Lasca na porta", null, null,
                AnaliseVistoria.GravidadeAchado.ALTA, AnaliseVistoria.ConfiancaAchado.BAIXA, null, null, null, null, null);

        ConsolidadorAchados.Consolidacao resGrav = consolidador.consolidar(
                new AnaliseVistoria(2, List.of(imagem(1L, amb, baixa), imagem(2L, amb, alta))),
                List.of(new ConsolidadorAchados.AmbienteInfo(1L, "Sala", 0)), List.of());
        assertThat(resGrav.apontamentos().getFirst().representante().imagemId()).isEqualTo(2L);
        assertThat(resGrav.apontamentos().getFirst().gravidade()).isEqualTo(AnaliseVistoria.GravidadeAchado.ALTA);
        assertThat(resGrav.apontamentos().getFirst().confianca()).isEqualTo(AnaliseVistoria.ConfiancaAchado.BAIXA);

        // Caso 2: mesma gravidade, maior confiança
        AnaliseVistoria.AchadoIa confMedia = new AnaliseVistoria.AchadoIa(0, "C", "Porta", "T", "Lasca na porta", null, null,
                AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.MEDIA, null, null, null, null, null);
        AnaliseVistoria.AchadoIa confAlta = new AnaliseVistoria.AchadoIa(0, "C", "Porta", "T", "Lasca na porta", null, null,
                AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.ALTA, null, null, null, null, null);

        ConsolidadorAchados.Consolidacao resConf = consolidador.consolidar(
                new AnaliseVistoria(2, List.of(imagem(1L, amb, confMedia), imagem(2L, amb, confAlta))),
                List.of(new ConsolidadorAchados.AmbienteInfo(1L, "Sala", 0)), List.of());
        assertThat(resConf.apontamentos().getFirst().representante().imagemId()).isEqualTo(2L);

        // Caso 3: tem areaMarcada
        AnaliseVistoria.AchadoIa semArea = new AnaliseVistoria.AchadoIa(0, "C", "Porta", "T", "Lasca na porta", null, null,
                AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.MEDIA, null, null, null, null, null);
        AnaliseVistoria.AchadoIa comArea = new AnaliseVistoria.AchadoIa(0, "C", "Porta", "T", "Lasca na porta", null, null,
                AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.MEDIA, null, null, null,
                new AnaliseVistoria.AreaMarcada(0.1, 0.1, 0.2, 0.2), null);

        ConsolidadorAchados.Consolidacao resArea = consolidador.consolidar(
                new AnaliseVistoria(2, List.of(imagem(1L, amb, semArea), imagem(2L, amb, comArea))),
                List.of(new ConsolidadorAchados.AmbienteInfo(1L, "Sala", 0)), List.of());
        assertThat(resArea.apontamentos().getFirst().representante().imagemId()).isEqualTo(2L);

        // Caso 4: DETALHE antes de VISAO_GERAL
        ConsolidadorAchados.Consolidacao resCat = consolidador.consolidar(
                new AnaliseVistoria(2, List.of(imagem(1L, amb, semArea), imagem(2L, ambDetalhe, semArea))),
                List.of(new ConsolidadorAchados.AmbienteInfo(1L, "Sala", 0)), List.of());
        assertThat(resCat.apontamentos().getFirst().representante().imagemId()).isEqualTo(2L);

        // Caso 5: menor imagemId
        ConsolidadorAchados.Consolidacao resId = consolidador.consolidar(
                new AnaliseVistoria(2, List.of(imagem(10L, amb, semArea), imagem(5L, amb, semArea))),
                List.of(new ConsolidadorAchados.AmbienteInfo(1L, "Sala", 0)), List.of());
        assertThat(resId.apontamentos().getFirst().representante().imagemId()).isEqualTo(5L);
    }

    @Test
    void deveCalcularRespondidoEDecisaoMaisRecente() {
        AnaliseVistoria.AmbienteImagem amb =
                new AnaliseVistoria.AmbienteImagem(1L, "Sala", CategoriaEvidencia.VISAO_GERAL);
        AnaliseVistoria.AchadoIa a1 = new AnaliseVistoria.AchadoIa(0, "C", "Porta", "T", "Lasca na porta", null, null,
                AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.MEDIA, null, null, null, null, null);
        AnaliseVistoria.AchadoIa a2 = new AnaliseVistoria.AchadoIa(0, "C", "Porta", "T", "Lasca na porta", null, null,
                AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.MEDIA, null, null, null, null, null);

        AnaliseVistoria analise = new AnaliseVistoria(2, List.of(imagem(1L, amb, a1), imagem(2L, amb, a2)));

        // 1 membro respondido -> respondido = false
        List<RevisaoAchado> revParcial = List.of(
                new RevisaoAchado(1L, 0, DecisaoRevisao.CONCORDO, "Ok", null, Instant.parse("2026-10-10T10:00:00Z"))
        );
        ConsolidadorAchados.Consolidacao resParcial = consolidador.consolidar(
                analise, List.of(new ConsolidadorAchados.AmbienteInfo(1L, "Sala", 0)), revParcial);
        assertThat(resParcial.apontamentos().getFirst().respondido()).isFalse();
        assertThat(resParcial.apontamentos().getFirst().decisao()).isEqualTo("CONCORDO");

        // 2 membros respondidos -> respondido = true, decisão mais recente vence
        List<RevisaoAchado> revTotal = List.of(
                new RevisaoAchado(1L, 0, DecisaoRevisao.CONCORDO, "Ok", null, Instant.parse("2026-10-10T10:00:00Z")),
                new RevisaoAchado(2L, 0, DecisaoRevisao.CONTESTO, "Não concordo", null, Instant.parse("2026-10-10T10:05:00Z"))
        );
        ConsolidadorAchados.Consolidacao resTotal = consolidador.consolidar(
                analise, List.of(new ConsolidadorAchados.AmbienteInfo(1L, "Sala", 0)), revTotal);
        assertThat(resTotal.apontamentos().getFirst().respondido()).isTrue();
        assertThat(resTotal.apontamentos().getFirst().decisao()).isEqualTo("CONTESTO");
    }

    @Test
    void deveDistinguirPortaoDePortaEPisoDeRejunteETomadaEmParede() {
        // Portão não vira porta
        assertThat(ElementoInspecao.inferir(null, "Área externa", "Portão com ferrugem"))
                .isEqualTo(ElementoInspecao.PORTAO);

        // Piso e rejuntes vira piso
        assertThat(ElementoInspecao.inferir(null, "Piso e rejuntes", "Poeira acumulada"))
                .isEqualTo(ElementoInspecao.PISO_RODAPE);

        // Parede com tomada desalinhada vira tomada
        assertThat(ElementoInspecao.inferir(null, "Parede", "A tomada está desalinhada"))
                .isEqualTo(ElementoInspecao.TOMADAS_INTERRUPTORES);
    }

    @Test
    void portasEmLocalizacoesDistintasNoMesmoAmbienteNaoJuntam() {
        var ambiente = new AnaliseVistoria.AmbienteImagem(1L, "Sala", CategoriaEvidencia.DETALHE);
        var entrada = new AnaliseVistoria.AchadoIa(0, "C", "Porta", "T", "Lasca na porta", null, null,
                AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.ALTA,
                null, "Porta de entrada", null, null, null);
        var banheiro = new AnaliseVistoria.AchadoIa(0, "C", "Porta", "T", "Lasca na porta", null, null,
                AnaliseVistoria.GravidadeAchado.MEDIA, AnaliseVistoria.ConfiancaAchado.ALTA,
                null, "Porta do banheiro", null, null, null);
        var resultado = consolidador.consolidar(new AnaliseVistoria(2, List.of(
                imagem(1L, ambiente, entrada), imagem(2L, ambiente, banheiro))), List.of(), List.of());
        assertThat(resultado.apontamentos()).hasSize(2);
        assertThat(resultado.apontamentos()).allSatisfy(a -> assertThat(a.membros()).hasSize(1));
    }

    private AnaliseVistoria.ImagemAnalise imagem(long id, AnaliseVistoria.AmbienteImagem amb, AnaliseVistoria.AchadoIa achado) {
        return new AnaliseVistoria.ImagemAnalise(
                id, "storage/path-" + id, "ana-" + id, amb,
                "Resumo", List.of(), null,
                new AnaliseVistoria.QualidadeImagem(AnaliseVistoria.QualidadeEvidencia.SUFICIENTE, List.of()),
                List.of(achado)
        );
    }
}
