package br.com.vistoriapredial.vistoria.application.report;

import br.com.vistoriapredial.vistoria.application.report.RelatorioPdfFixtures.Achado;
import br.com.vistoriapredial.vistoria.application.report.RelatorioPdfFixtures.Comodo;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import br.com.vistoriapredial.vistoria.domain.Vistoria;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.regex.MatchResult;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static br.com.vistoriapredial.vistoria.application.report.RelatorioPdfFixtures.textoPorPagina;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Resumo na primeira página do PDF (AC-P1): quem abre o relatório vê, sem folhear, quantos
 * apontamentos há por gravidade e por ambiente — e os números batem com o corpo do documento.
 */
class RelatorioPdfResumoTest {

    private final RelatorioPdfFixtures fixtures = new RelatorioPdfFixtures();
    private final RelatorioPdfService servico = fixtures.servico();

    private static Achado achado(String area, String gravidade) {
        return new Achado(area, "dano_" + area, null, "Dano visível em " + area + ".", gravidade,
                "Solicitar reparo.", area + " junto à porta", new double[] {0.3, 0.3, 0.2, 0.2});
    }

    private static String normalizar(String texto) {
        return texto.replaceAll("\\s+", " ");
    }

    /** Trecho do resumo na página 1, para não contar os selos dos cartões do corpo. */
    private static String trechoDoResumo(String primeiraPagina) {
        int inicio = primeiraPagina.indexOf("RESUMO DOS APONTAMENTOS");
        assertThat(inicio).as("resumo na primeira página").isGreaterThanOrEqualTo(0);
        int fim = primeiraPagina.indexOf("Total:", inicio);
        assertThat(fim).as("linha de total do resumo").isGreaterThan(inicio);
        return primeiraPagina.substring(inicio, Math.min(primeiraPagina.length(), fim + "Total: 999".length()));
    }

    private static int quantidade(String resumo, String rotulo) {
        Matcher m = Pattern.compile(Pattern.quote(rotulo) + " (\\d+)").matcher(resumo);
        return m.find() ? Integer.parseInt(m.group(1)) : -1;
    }

    @Test
    void primeiraPaginaResumePorGravidadeEPorAmbienteESomaOMesmoTotalDoCorpo() throws Exception {
        Vistoria vistoria = fixtures.vistoria(List.of(
                new Comodo(TipoAmbiente.SALA, "Sala", 3, List.of(
                        achado("parede", "ALTA"), achado("piso", "MEDIA"), achado("teto", "BAIXA"))),
                new Comodo(TipoAmbiente.COZINHA, "Cozinha", 2, List.of(achado("bancada", "MEDIA"))),
                new Comodo(TipoAmbiente.QUARTO, "Quarto", 2, List.of())), Map.of());

        byte[] pdf = servico.gerar(vistoria);
        RelatorioPdfFixtures.renderizarPaginas(pdf, "resumo");
        List<String> paginas = textoPorPagina(pdf);
        String resumo = trechoDoResumo(normalizar(paginas.get(0)));
        long apontamentosNoCorpo = Pattern.compile("\\bA\\d{2}\\b")
                .matcher(normalizar(String.join("\n", paginas))).results()
                .map(MatchResult::group).distinct().count();

        assertThat(quantidade(resumo, "Atenção")).isEqualTo(1);
        assertThat(quantidade(resumo, "Checar")).isEqualTo(2);
        assertThat(quantidade(resumo, "Leve")).isEqualTo(1);
        assertThat(quantidade(resumo, "Sala")).isEqualTo(3);
        assertThat(quantidade(resumo, "Cozinha")).isEqualTo(1);
        assertThat(resumo).as("ambiente sem apontamento não entra na contagem").doesNotContain("Quarto");
        assertThat(quantidade(resumo, "Total:")).isEqualTo(4);
        assertThat(apontamentosNoCorpo).as("o resumo bate com os apontamentos listados").isEqualTo(4);
    }

    @Test
    void semApontamentosDizQueNaoHaAchadosSemSugerirImovelAprovado() throws Exception {
        Vistoria vistoria = fixtures.vistoria(List.of(
                new Comodo(TipoAmbiente.SALA, "Sala", 2, List.of())), Map.of());

        String primeiraPagina = normalizar(textoPorPagina(servico.gerar(vistoria)).get(0));

        assertThat(primeiraPagina).contains("RESUMO DOS APONTAMENTOS", "Nenhum apontamento da IA",
                "não significa que o imóvel está sem problemas");
        assertThat(primeiraPagina).doesNotContainIgnoringCase("aprovado");
    }
}
