package br.com.vistoriapredial.vistoria.application.report;

import br.com.vistoriapredial.vistoria.application.report.RelatorioPdfFixtures.Achado;
import br.com.vistoriapredial.vistoria.application.report.RelatorioPdfFixtures.Comodo;
import br.com.vistoriapredial.vistoria.domain.TipoAmbiente;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;
import java.util.Map;

import static br.com.vistoriapredial.vistoria.application.report.RelatorioPdfFixtures.VISTORIA_ID;
import static br.com.vistoriapredial.vistoria.application.report.RelatorioPdfFixtures.textoPorPagina;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Paginação do PDF (A07/AC-14): identificação e número em toda página, aviso sem
 * página própria, título de cômodo junto do conteúdo e texto longo íntegro.
 */
class RelatorioPdfPaginacaoTest {

    private static final String AVISO = "Não é laudo técnico";

    private final RelatorioPdfFixtures fixtures = new RelatorioPdfFixtures();
    private final RelatorioPdfService servico = fixtures.servico();

    @Test
    void cadaPaginaTemIdentificacaoDaVistoriaENumeracao() throws Exception {
        byte[] pdf = servico.gerar(fixtures.auditoria());
        List<String> paginas = textoPorPagina(pdf);
        RelatorioPdfFixtures.renderizarPaginas(pdf, "auditoria");

        assertThat(paginas).hasSizeGreaterThan(1);
        for (int i = 0; i < paginas.size(); i++) {
            assertThat(paginas.get(i))
                    .as("página %d", i + 1)
                    .contains("Vistoria nº " + VISTORIA_ID)
                    .contains("Página " + (i + 1) + " de " + paginas.size());
        }
    }

    @Test
    void avisoFicaNaSecaoInicialENenhumaPaginaTemSoOAviso() throws Exception {
        List<String> paginas = textoPorPagina(servico.gerar(fixtures.auditoria()));

        assertThat(paginas.get(0)).contains(AVISO);
        for (int i = 0; i < paginas.size(); i++) {
            assertThat(semAviso(corpo(paginas.get(i))))
                    .as("página %d precisa ter conteúdo além do aviso", i + 1)
                    .isNotBlank();
        }
    }

    @Test
    void tituloDeComodoNuncaTerminaAPagina() throws Exception {
        List<Comodo> comodos = List.of(
                new Comodo(TipoAmbiente.SALA, "Sala", 4, List.of(
                        Achado.simples("parede", "Fissura fina acima da janela."),
                        Achado.simples("piso", "Peça de piso com lasca na borda."),
                        Achado.simples("janela", "Vedação da janela ressecada."))),
                new Comodo(TipoAmbiente.COZINHA, "Cozinha", 4, List.of(
                        Achado.simples("bancada", "Rejunte falhado na junção da bancada."),
                        Achado.simples("porta", "Porta com amassado no painel inferior."),
                        Achado.simples("teto", "Mancha no forro próxima à coifa."))),
                new Comodo(TipoAmbiente.BANHEIRO, "Banheiro", 4, List.of(
                        Achado.simples("box", "Silicone do box descolado."))));
        List<String> paginas = textoPorPagina(servico.gerar(fixtures.vistoria(comodos, Map.of())));
        List<String> titulos = List.of("SALA", "COZINHA", "BANHEIRO");

        for (int i = 0; i < paginas.size(); i++) {
            List<String> linhas = Arrays.stream(corpo(paginas.get(i)).split("\\R"))
                    .map(String::strip).filter(linha -> !linha.isEmpty()).toList();
            assertThat(titulos).as("última linha da página %d", i + 1).doesNotContain(linhas.get(linhas.size() - 1));
        }
    }

    @Test
    void cardIdentificaOComodoParaPaginaDeContinuacao() throws Exception {
        List<String> linhas = textoPorPagina(servico.gerar(fixtures.auditoria())).stream()
                .flatMap(pagina -> Arrays.stream(pagina.split("\\R")).map(String::strip))
                .toList();

        // Uma linha "Axx · cômodo" por card, além do título em caixa alta.
        assertThat(linhas.stream().filter(l -> l.matches("A\\d{2} · Sala")).count()).isEqualTo(2);
        assertThat(linhas.stream().filter(l -> l.matches("A\\d{2} · Cozinha")).count()).isEqualTo(2);
    }

    @Test
    void textoLongoNaoECortado() throws Exception {
        // Perto do limite de 2.000 caracteres aceito pelo parser da análise.
        String longa = ("Descrição extensa do apontamento para testar a quebra de página sem cortar o conteúdo. ").repeat(21)
                + "FIM-DA-DESCRICAO";
        List<Comodo> comodos = List.of(new Comodo(TipoAmbiente.SALA, "Sala", 2, List.of(
                new Achado("parede", "fissura", null, longa, "ALTA", "Avaliar.", "parede norte", new double[] {0.1, 0.1, 0.2, 0.2}),
                Achado.simples("piso", "Peça de piso com lasca na borda."))));
        byte[] pdf = servico.gerar(fixtures.vistoria(comodos, Map.of()));
        RelatorioPdfFixtures.renderizarPaginas(pdf, "texto-longo");
        String texto = String.join(" ", textoPorPagina(pdf).stream().map(RelatorioPdfPaginacaoTest::corpo).toList())
                .replaceAll("\\s+", " ");

        assertThat(texto).contains("FIM-DA-DESCRICAO").contains("Peça de piso com lasca na borda.");
        assertThat(texto.split("Descrição extensa do apontamento", -1).length - 1).isGreaterThanOrEqualTo(21);
    }

    /** Remove as linhas de cabeçalho e rodapé repetidas em toda página. */
    private static String corpo(String pagina) {
        return Arrays.stream(pagina.split("\\R"))
                .filter(linha -> !linha.contains("Vistoria nº " + VISTORIA_ID))
                .filter(linha -> !linha.strip().matches("Página \\d+ de \\d+"))
                .reduce("", (a, b) -> a + b + "\n");
    }

    private static String semAviso(String corpo) {
        String normalizado = corpo.replaceAll("\\s+", " ");
        int inicio = normalizado.indexOf("Este relatório organiza");
        int fim = normalizado.indexOf("for necessária.");
        if (inicio < 0 || fim < 0) return normalizado.strip();
        return (normalizado.substring(0, inicio) + normalizado.substring(fim + "for necessária.".length())).strip();
    }
}
