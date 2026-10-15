package br.com.vistoriapredial.vistoria.application.report;

import br.com.vistoriapredial.vistoria.application.report.RelatorioPdfFixtures.Achado;
import br.com.vistoriapredial.vistoria.application.report.RelatorioPdfFixtures.Comodo;
import br.com.vistoriapredial.vistoria.application.report.RelatorioPdfFixtures.ComplementoFixture;
import br.com.vistoriapredial.vistoria.application.review.DecisaoRevisao;
import br.com.vistoriapredial.vistoria.application.review.RevisaoAchado;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.cos.COSName;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.junit.jupiter.api.Test;

import java.awt.image.BufferedImage;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static br.com.vistoriapredial.vistoria.application.report.RelatorioPdfFixtures.textoPorPagina;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * C11: o PDF de um ponto esclarecido mostra original e detalhe integrais, a comparação como leitura
 * automática (nunca certeza), as limitações, a resposta anterior e a atual, sem confundir a área da
 * foto original com recorte do detalhe.
 */
class RelatorioPdfComplementoTest {

    private static final UUID COMPLEMENTO = UUID.fromString("00000000-0000-0000-0000-0000000000c1");
    private static final double[] CAIXA_DETALHE = {0.4, 0.4, 0.3, 0.3};

    private final RelatorioPdfFixtures fixtures = new RelatorioPdfFixtures();
    private final RelatorioPdfService servico = fixtures.servico();

    /** Sala com 5 fotos: F01..F04 visão geral (achado na F01) e F05 = detalhe, de proporção própria. */
    private Vistoria sala() {
        fixtures.fotoComDimensao(500L, 1000, 1000); // original quadrada (proporção 1,0)
        fixtures.fotoComDimensao(504L, 800, 1400); // detalhe vertical (proporção ~0,57)
        return fixtures.vistoria(List.of(new Comodo(TipoAmbiente.SALA, "Sala", 5, List.of(
                new Achado("parede", "fissura", null, "Fissura fina acima da janela.", "MEDIA",
                        "Solicitar reparo.", "parede norte", new double[] {0.1, 0.1, 0.25, 0.25})))), Map.of());
    }

    private ComplementoFixture comp(String resultado, String correspondencia, List<Integer> relacionados, boolean dispensado,
            List<String> limitacoes, String respostaAnterior) {
        return new ComplementoFixture(COMPLEMENTO, 500L, 0, 504L, dispensado, resultado, correspondencia, relacionados,
                limitacoes, respostaAnterior, CAIXA_DETALHE);
    }

    private String texto(byte[] pdf) throws Exception {
        return String.join("\n", textoPorPagina(pdf)).replaceAll("\\s+", " ");
    }

    private List<BufferedImage> imagens(byte[] pdf) throws Exception {
        List<BufferedImage> lista = new ArrayList<>();
        try (PDDocument document = Loader.loadPDF(pdf)) {
            for (PDPage page : document.getPages()) {
                for (COSName nome : page.getResources().getXObjectNames()) {
                    if (page.getResources().getXObject(nome) instanceof PDImageXObject imagem) lista.add(imagem.getImage());
                }
            }
        }
        return lista;
    }

    private long comProporcao(List<BufferedImage> imagens, double alvo) {
        return imagens.stream().filter(i -> Math.abs((double) i.getWidth() / i.getHeight() - alvo) < 0.03).count();
    }

    /** Há pixels na cor da marcação (amarelo da área apontada)? JPEG altera um pouco a cor, então há tolerância. */
    private boolean temMarcacao(BufferedImage imagem) {
        int achados = 0;
        for (int y = 0; y < imagem.getHeight(); y++) {
            for (int x = 0; x < imagem.getWidth(); x++) {
                int rgb = imagem.getRGB(x, y);
                int r = (rgb >> 16) & 0xFF, g = (rgb >> 8) & 0xFF, b = rgb & 0xFF;
                if (Math.abs(r - 0xFA) < 35 && Math.abs(g - 0xCC) < 35 && Math.abs(b - 0x15) < 60) achados++;
            }
        }
        return achados > 25;
    }

    @Test
    void reforcoMostraParDeFotosIntegraisComparacaoLimitacoesERespostaAnterior() throws Exception {
        Vistoria vistoria = sala();
        byte[] semComplemento = servico.gerar(vistoria);
        long verticaisAntes = comProporcao(imagens(semComplemento), 800.0 / 1400);
        fixtures.comComplementos(vistoria, comp("REFORCA_INDICIO", "MESMA_REGIAO", List.of(0), false,
                List.of("Foto um pouco tremida."), "Achei que era sombra."));

        byte[] pdf = servico.gerar(vistoria);
        RelatorioPdfFixtures.renderizarPaginas(pdf, "complemento-reforcado");
        String texto = texto(pdf);

        assertThat(texto).contains("Evidências deste ponto", "Comparação das fotos", "F01 · Original", "F05 · Detalhe");
        assertThat(texto).contains("O detalhe reforça o indício nas fotos");
        assertThat(texto).contains("Limitações", "Foto um pouco tremida.", "não é laudo");
        assertThat(texto).contains("Resposta anterior", "Achei que era sombra.");
        // a suspeita original continua descrita
        assertThat(texto).contains("OBSERVAÇÃO DA ANÁLISE AUTOMÁTICA", "Fissura fina acima da janela.");
        // as duas fotos específicas aparecem a mais no bloco (além do atlas), integrais
        assertThat(comProporcao(imagens(pdf), 800.0 / 1400)).isEqualTo(verticaisAntes + 1);
    }

    @Test
    void areaDaOriginalNaoViraRecorteDoDetalheSemRoiPropria() throws Exception {
        Vistoria comRoi = sala();
        fixtures.comComplementos(comRoi, comp("REFORCA_INDICIO", "MESMA_REGIAO", List.of(0), false, List.of(), null));
        Vistoria semRoi = sala();
        fixtures.comComplementos(semRoi, comp("NAO_SUSTENTA_INDICIO", "MESMA_REGIAO", List.of(), false, List.of(), null));

        List<BufferedImage> detalhesComRoi = imagens(servico.gerar(comRoi)).stream()
                .filter(i -> Math.abs((double) i.getWidth() / i.getHeight() - 800.0 / 1400) < 0.03).toList();
        List<BufferedImage> detalhesSemRoi = imagens(servico.gerar(semRoi)).stream()
                .filter(i -> Math.abs((double) i.getWidth() / i.getHeight() - 800.0 / 1400) < 0.03).toList();

        assertThat(detalhesComRoi.stream().filter(this::temMarcacao).count()).isEqualTo(1);
        assertThat(detalhesSemRoi.stream().filter(this::temMarcacao).count()).isZero();
    }

    @Test
    void naoSustentaNaoAfirmaInexistenciaNemApagaASuspeitaOriginal() throws Exception {
        Vistoria vistoria = sala();
        fixtures.comComplementos(vistoria, comp("NAO_SUSTENTA_INDICIO", "MESMA_REGIAO", List.of(), false, List.of(), null));

        byte[] pdf = servico.gerar(vistoria);
        RelatorioPdfFixtures.renderizarPaginas(pdf, "complemento-nao-sustenta");
        String texto = texto(pdf);

        assertThat(texto).contains("O detalhe não sustenta o indício inicial; isso não descarta um problema");
        assertThat(texto).contains("OBSERVAÇÃO DA ANÁLISE AUTOMÁTICA", "Fissura fina acima da janela.");
        assertThat(texto).doesNotContainIgnoringCase("aprovado").doesNotContainIgnoringCase("problema inexistente")
                .doesNotContain("não há problema");
    }

    @Test
    void outraRegiaoOuInconclusivoPedeCautelaSemConcluir() throws Exception {
        Vistoria vistoria = sala();
        fixtures.comComplementos(vistoria, comp("INCONCLUSIVO", "OUTRA_REGIAO", List.of(), false, List.of(), null));

        byte[] pdf = servico.gerar(vistoria);
        RelatorioPdfFixtures.renderizarPaginas(pdf, "complemento-inconclusivo");
        String texto = texto(pdf);

        assertThat(texto).contains("Ainda não foi possível esclarecer este ponto", "outra região");
        assertThat(texto).doesNotContain("O detalhe reforça").doesNotContain("não sustenta");
    }

    @Test
    void falhaDispensadaFicaRegistradaComoLimitacaoEnaoComoConfirmacao() throws Exception {
        Vistoria vistoria = sala();
        fixtures.comComplementos(vistoria, comp(null, null, List.of(), true,
                List.of("Esclarecimento dispensado após falha técnica."), null));

        byte[] pdf = servico.gerar(vistoria);
        RelatorioPdfFixtures.renderizarPaginas(pdf, "complemento-dispensado");
        String texto = texto(pdf);

        assertThat(texto).contains("Comparação das fotos", "seguiu sem este esclarecimento");
        assertThat(texto).contains("Limitações", "Esclarecimento dispensado após falha técnica.");
        assertThat(texto).doesNotContain("O detalhe reforça");
    }

    @Test
    void doisPontosComEsclarecimentoGeramDoisBlocosComSuasProprias() throws Exception {
        fixtures.fotoComDimensao(500L, 1000, 1000);
        fixtures.fotoComDimensao(501L, 1000, 1000);
        fixtures.fotoComDimensao(504L, 800, 1400);
        Vistoria vistoria = fixtures.vistoria(List.of(new Comodo(TipoAmbiente.SALA, "Sala", 5, List.of(
                Achado.simples("parede", "Fissura fina acima da janela."),
                Achado.simples("piso", "Peça de piso com lasca na borda.")))), Map.of());
        fixtures.comComplementos(vistoria,
                new ComplementoFixture(UUID.randomUUID(), 500L, 0, 504L, false, "REFORCA_INDICIO", "MESMA_REGIAO", List.of(0), List.of(), null, CAIXA_DETALHE),
                new ComplementoFixture(UUID.randomUUID(), 501L, 0, 504L, true, null, null, List.of(), List.of("Falha técnica."), null, CAIXA_DETALHE));

        byte[] pdf = servico.gerar(vistoria);
        RelatorioPdfFixtures.renderizarPaginas(pdf, "complemento-dois-pontos");
        String texto = texto(pdf);

        assertThat(texto.split("Comparação das fotos", -1).length - 1).isEqualTo(2);
        assertThat(texto).contains("F01 · Original", "F02 · Original");
    }

    @Test
    void semComplementoOPdfNaoGanhaBlocoNenhum() throws Exception {
        String texto = texto(servico.gerar(sala()));

        assertThat(texto).doesNotContain("Comparação das fotos", "Evidências deste ponto", "Resposta anterior");
    }

    @Test
    void respostaAtualContinuaVindaDaManifestacaoDaPessoa() throws Exception {
        Vistoria vistoria = fixtures.vistoria(List.of(new Comodo(TipoAmbiente.SALA, "Sala", 5, List.of(
                Achado.simples("parede", "Fissura fina acima da janela.")))), Map.of(
                0, new RevisaoAchado(500L, 0, DecisaoRevisao.CONCORDO, "Vi de perto, é fissura.", null,
                        Instant.parse("2026-10-14T14:00:00Z"), COMPLEMENTO)));
        fixtures.comComplementos(vistoria, comp("REFORCA_INDICIO", "MESMA_REGIAO", List.of(0), false, List.of(), "Achei que era sombra."));

        String texto = texto(servico.gerar(vistoria));

        assertThat(texto).contains("Resposta anterior", "Achei que era sombra.");
        assertThat(texto).contains("Resposta do cliente: confirmou o apontamento — Vi de perto, é fissura.");
    }
}
