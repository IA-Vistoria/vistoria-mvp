package br.com.vistoriapredial.vistoria.application.report;

import br.com.vistoriapredial.vistoria.application.report.RelatorioPdfFixtures.Achado;
import br.com.vistoriapredial.vistoria.application.report.RelatorioPdfFixtures.Comodo;
import br.com.vistoriapredial.vistoria.application.report.RelatorioPdfFixtures.ComplementoFixture;
import br.com.vistoriapredial.vistoria.application.review.DecisaoRevisao;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static br.com.vistoriapredial.vistoria.application.report.RelatorioPdfFixtures.decisao;
import static br.com.vistoriapredial.vistoria.application.report.RelatorioPdfFixtures.textoPorPagina;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Cabeçalho do PDF: a linha de totais concorda em número ("1 ambiente", "2 ambientes") e,
 * quando o relatório é parcial, diz isso logo no topo, e não só no corpo do documento.
 */
class RelatorioPdfCabecalhoTest {

    private final RelatorioPdfFixtures fixtures = new RelatorioPdfFixtures();
    private final RelatorioPdfService servico = fixtures.servico();

    private String texto(Vistoria vistoria) throws Exception {
        return String.join("\n", textoPorPagina(servico.gerar(vistoria))).replaceAll("\\s+", " ");
    }

    @Test
    void totaisNoSingularQuandoHaUmDeCada() throws Exception {
        Vistoria vistoria = fixtures.vistoria(List.of(
                new Comodo(TipoAmbiente.SALA, "Sala", 1, List.of(Achado.simples("parede", "Fissura fina acima da janela.")))), Map.of());

        String texto = texto(vistoria);

        assertThat(texto).contains("1 ambiente · 1 foto · 1 apontamento");
        assertThat(texto).doesNotContain("1 ambientes").doesNotContain("1 fotos").doesNotContain("1 apontamentos");
    }

    @Test
    void totaisNoPluralQuandoHaMaisDeUm() throws Exception {
        Vistoria vistoria = fixtures.vistoria(List.of(
                new Comodo(TipoAmbiente.SALA, "Sala", 1, List.of(Achado.simples("parede", "Fissura fina acima da janela."))),
                new Comodo(TipoAmbiente.COZINHA, "Cozinha", 1, List.of(Achado.simples("piso", "Peça de piso com lasca na borda.")))), Map.of());

        assertThat(texto(vistoria)).contains("2 ambientes · 2 fotos · 2 apontamentos");
    }

    @Test
    void zeroUsaOPlural() throws Exception {
        Vistoria vistoria = fixtures.vistoria(List.of(new Comodo(TipoAmbiente.SALA, "Sala", 0, List.of())), Map.of());

        assertThat(texto(vistoria)).contains("1 ambiente · 0 fotos · 0 apontamentos");
    }

    // ---- Selo "Relatório parcial": mesma regra da tela de confirmação (spec acabamento-ux, D1 e D2) ----

    private static final String SELO = "relatório parcial";

    private Vistoria salaSuficienteRespondida() {
        return fixtures.vistoria(List.of(
                new Comodo(TipoAmbiente.SALA, "Sala", 1, List.of(Achado.simples("parede", "Fissura fina acima da janela.")))),
                Map.of(0, decisao(500L, DecisaoRevisao.CONCORDO, null)));
    }

    private void exigeSeloNoTopo(String texto) {
        int selo = texto.toLowerCase().indexOf(SELO);
        assertThat(selo).as("selo '%s' no documento", SELO).isGreaterThanOrEqualTo(0);
        assertThat(selo).as("selo antes da cobertura detalhada")
                .isLessThan(texto.indexOf("COBERTURA DO IMÓVEL"));
    }

    @Test
    void relatorioCompletoNaoMostraSelo() throws Exception {
        assertThat(texto(salaSuficienteRespondida()).toLowerCase()).doesNotContain(SELO);
    }

    @Test
    void ambienteSemEvidenciaSuficienteTornaParcialNoTopo() throws Exception {
        Vistoria vistoria = fixtures.vistoria(List.of(
                new Comodo(TipoAmbiente.SALA, "Sala", 1, List.of(Achado.simples("parede", "Fissura fina acima da janela."))),
                new Comodo(TipoAmbiente.COZINHA, "Cozinha", 0, List.of())),
                Map.of(0, decisao(500L, DecisaoRevisao.CONCORDO, null)));

        String texto = texto(vistoria);

        exigeSeloNoTopo(texto);
        assertThat(texto).contains("1 de 2 ambientes com lacuna de cobertura");
    }

    @Test
    void ambienteComApontamentoEFotosInsuficientesNaoEhLacunaComoNaTela() throws Exception {
        // Mesma regra de ChecklistScreen: a lacuna é "sem foto" ou "sem apontamento, sem limpeza e sem evidência suficiente".
        Vistoria vistoria = fixtures.vistoria(List.of(
                new Comodo(TipoAmbiente.SALA, "Sala", 2, List.of(Achado.simples("parede", "Fissura fina acima da janela.")), "INSUFICIENTE")),
                Map.of(0, decisao(500L, DecisaoRevisao.CONCORDO, null)));

        assertThat(texto(vistoria).toLowerCase()).doesNotContain(SELO);
    }

    @Test
    void ambienteSemApontamentoEComFotosInsuficientesEhLacuna() throws Exception {
        Vistoria vistoria = fixtures.vistoria(List.of(
                new Comodo(TipoAmbiente.SALA, "Sala", 2, List.of(), "INSUFICIENTE")), Map.of());

        String texto = texto(vistoria);

        exigeSeloNoTopo(texto);
        assertThat(texto).contains("1 de 1 ambiente com lacuna de cobertura");
    }

    @Test
    void apontamentoNaoAvaliadoTornaParcialNoTopo() throws Exception {
        Vistoria vistoria = fixtures.vistoria(List.of(
                new Comodo(TipoAmbiente.SALA, "Sala", 1, List.of(Achado.simples("parede", "Fissura fina acima da janela.")))),
                Map.of(0, decisao(500L, DecisaoRevisao.CONTEXTO_ADICIONAL, "Não consigo avaliar agora no local.")));

        String texto = texto(vistoria);

        exigeSeloNoTopo(texto);
        assertThat(texto).contains("1 apontamento não avaliado");
    }

    private Vistoria salaComDetalhe() {
        fixtures.fotoComDimensao(500L, 1000, 1000);
        fixtures.fotoComDimensao(504L, 800, 1400);
        return fixtures.vistoria(List.of(new Comodo(TipoAmbiente.SALA, "Sala", 5, List.of(
                new Achado("parede", "fissura", null, "Fissura fina acima da janela.", "MEDIA",
                        "Solicitar reparo.", "parede norte", new double[] {0.1, 0.1, 0.25, 0.25})))),
                Map.of(0, decisao(500L, DecisaoRevisao.CONCORDO, null)));
    }

    private ComplementoFixture esclarecimento(boolean dispensado, String resultado, String correspondencia) {
        return new ComplementoFixture(UUID.fromString("00000000-0000-0000-0000-0000000000c1"), 500L, 0, 504L, dispensado,
                resultado, correspondencia, List.of(), List.of(), null, new double[] {0.4, 0.4, 0.3, 0.3});
    }

    @Test
    void esclarecimentoSemConclusaoTornaParcialNoTopo() throws Exception {
        Vistoria vistoria = salaComDetalhe();
        fixtures.comComplementos(vistoria, esclarecimento(false, "INCONCLUSIVO", "OUTRA_REGIAO"));

        String texto = texto(vistoria);

        exigeSeloNoTopo(texto);
        assertThat(texto).contains("1 esclarecimento por foto sem conclusão");
    }

    @Test
    void pontoDispensadoAposFalhaTecnicaTornaParcialNoTopo() throws Exception {
        Vistoria vistoria = salaComDetalhe();
        fixtures.comComplementos(vistoria, esclarecimento(true, null, null));

        String texto = texto(vistoria);

        exigeSeloNoTopo(texto);
        assertThat(texto).contains("1 ponto seguiu sem esclarecimento");
    }

    @Test
    void esclarecimentoConcluidoNaoTornaParcial() throws Exception {
        Vistoria vistoria = salaComDetalhe();
        fixtures.comComplementos(vistoria, esclarecimento(false, "REFORCA_INDICIO", "MESMA_REGIAO"));

        assertThat(texto(vistoria).toLowerCase()).doesNotContain(SELO);
    }

    @Test
    void itemMarcadoComoInexistenteNaoTornaParcial() throws Exception {
        Vistoria vistoria = salaSuficienteRespondida();
        vistoria.getAmbientes().get(0).substituirElementosDispensados(Set.of(ElementoInspecao.TOMADAS_INTERRUPTORES));

        String texto = texto(vistoria);

        assertThat(texto).contains("Itens marcados como inexistentes em Sala");
        assertThat(texto.toLowerCase()).doesNotContain(SELO);
    }
}
