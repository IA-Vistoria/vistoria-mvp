package br.com.vistoriapredial.vistoria.domain;

import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class VistoriaAnaliseTest {

    private static final String DOCUMENTO_VALIDO = "{\"version\":2}";
    private static final LocalDateTime CONCLUIDA_EM =
            LocalDateTime.of(2026, 9, 30, 20, 0);

    @Test
    void deveColocarEmRevisaoAssimQueAAnaliseValidaForRegistrada() {
        Vistoria vistoria = aguardandoAnalise();

        vistoria.registrarAnalise(DOCUMENTO_VALIDO, CONCLUIDA_EM);

        assertThat(vistoria.getStatus()).isEqualTo(VistoriaStatus.REVISAO_PENDENTE);
        assertThat(vistoria.getPreLaudoIa()).isEqualTo(DOCUMENTO_VALIDO);
        assertThat(vistoria.getDataConclusao()).isEqualTo(CONCLUIDA_EM);
    }

    @Test
    void deveRejeitarDocumentoVazioSemAlterarEstado() {
        Vistoria vistoria = aguardandoAnalise();

        assertThatThrownBy(() -> vistoria.registrarAnalise("   ", CONCLUIDA_EM))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("O documento validado da análise é obrigatório.");
        assertThat(vistoria.getStatus()).isEqualTo(VistoriaStatus.AGUARDANDO_IA);
        assertThat(vistoria.getPreLaudoIa()).isNull();
        assertThat(vistoria.getDataConclusao()).isNull();
    }

    @Test
    void deveRejeitarConclusaoSemInstanteSemAlterarEstado() {
        Vistoria vistoria = aguardandoAnalise();

        assertThatThrownBy(() -> vistoria.registrarAnalise(DOCUMENTO_VALIDO, null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("O instante de conclusão da análise é obrigatório.");
        assertThat(vistoria.getStatus()).isEqualTo(VistoriaStatus.AGUARDANDO_IA);
        assertThat(vistoria.getPreLaudoIa()).isNull();
    }

    @Test
    void deveRegistrarFalhaSemFabricarDocumentoOuConclusao() {
        Vistoria vistoria = aguardandoAnalise();

        vistoria.falharAnalise();

        assertThat(vistoria.getStatus()).isEqualTo(VistoriaStatus.FALHA_IA);
        assertThat(vistoria.getPreLaudoIa()).isNull();
        assertThat(vistoria.getDataConclusao()).isNull();
    }

    @Test
    void deveRejeitarRegistroDeAnaliseForaDoEstadoEmAndamento() {
        Vistoria vistoria = new Vistoria();
        vistoria.setStatus(VistoriaStatus.EM_RASCUNHO);

        assertThatThrownBy(() -> vistoria.registrarAnalise(DOCUMENTO_VALIDO, CONCLUIDA_EM))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("A vistoria não possui análise em andamento.");
        assertThat(vistoria.getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);
    }

    @Test
    void deveRejeitarFalhaForaDoEstadoEmAndamento() {
        Vistoria vistoria = new Vistoria();
        vistoria.setStatus(VistoriaStatus.RELATORIO_DISPONIVEL);
        vistoria.setPreLaudoIa(DOCUMENTO_VALIDO);
        vistoria.setDataConclusao(CONCLUIDA_EM);

        assertThatThrownBy(vistoria::falharAnalise)
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("A vistoria não possui análise em andamento.");
        assertThat(vistoria.getStatus()).isEqualTo(VistoriaStatus.RELATORIO_DISPONIVEL);
        assertThat(vistoria.getPreLaudoIa()).isEqualTo(DOCUMENTO_VALIDO);
        assertThat(vistoria.getDataConclusao()).isEqualTo(CONCLUIDA_EM);
    }

    @Test
    void deveDisponibilizarRelatorioQuandoRevisaoEstaPendente() {
        Vistoria vistoria = new Vistoria();
        vistoria.setStatus(VistoriaStatus.REVISAO_PENDENTE);
        vistoria.setPreLaudoIa(DOCUMENTO_VALIDO);

        vistoria.disponibilizarRelatorio(CONCLUIDA_EM);

        assertThat(vistoria.getStatus()).isEqualTo(VistoriaStatus.RELATORIO_DISPONIVEL);
        assertThat(vistoria.getDataConclusao()).isEqualTo(CONCLUIDA_EM);
    }

    @Test
    void deveRejeitarDisponibilizarRelatorioForaDaRevisaoPendente() {
        Vistoria vistoria = aguardandoAnalise();

        assertThatThrownBy(() -> vistoria.disponibilizarRelatorio(CONCLUIDA_EM))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("A vistoria não está pronta para gerar o relatório.");
        assertThat(vistoria.getStatus()).isEqualTo(VistoriaStatus.AGUARDANDO_IA);
    }

    @Test
    void deveReabrirVistoriaComRevisaoPendentePreservandoManifestacoesEAnalisesDeImagens() {
        Vistoria vistoria = new Vistoria();
        vistoria.setStatus(VistoriaStatus.REVISAO_PENDENTE);
        vistoria.setPreLaudoIa(DOCUMENTO_VALIDO);
        vistoria.setDataConclusao(CONCLUIDA_EM);
        vistoria.setRevisaoUsuario("{\"algumaManifestacao\":true}");

        ImagemVistoria img = new ImagemVistoria();
        img.setUrl("uploads/foto.jpg");
        img.registrarAnaliseIndividual("{\"findings\":[]}");
        vistoria.getImagens().add(img);

        vistoria.reabrirParaNovasFotos();

        assertThat(vistoria.getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);
        assertThat(vistoria.getPreLaudoIa()).isNull();
        assertThat(vistoria.getDataConclusao()).isNull();
        assertThat(vistoria.getRevisaoUsuario()).isEqualTo("{\"algumaManifestacao\":true}");
        assertThat(vistoria.getImagens()).hasSize(1);
        assertThat(vistoria.getImagens().getFirst().getStatusAnalise()).isEqualTo(StatusAnaliseImagem.CONCLUIDA);
        assertThat(vistoria.getImagens().getFirst().getAnaliseJson()).isEqualTo("{\"findings\":[]}");
    }

    @Test
    void deveRejeitarReaberturaDeVistoriaComRelatorioDisponivel() {
        Vistoria vistoria = new Vistoria();
        vistoria.setStatus(VistoriaStatus.RELATORIO_DISPONIVEL);
        vistoria.setPreLaudoIa(DOCUMENTO_VALIDO);
        vistoria.setDataConclusao(CONCLUIDA_EM);
        vistoria.setRevisaoUsuario("{\"algumaManifestacao\":true}");

        assertThatThrownBy(vistoria::reabrirParaNovasFotos)
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Esta vistoria não pode ser reaberta para novas fotos neste estado.");
    }

    @Test
    void deveReabrirVistoriaComFalhaDeAnalise() {
        Vistoria vistoria = new Vistoria();
        vistoria.setStatus(VistoriaStatus.FALHA_IA);

        vistoria.reabrirParaNovasFotos();

        assertThat(vistoria.getStatus()).isEqualTo(VistoriaStatus.EM_RASCUNHO);
    }

    @Test
    void deveRejeitarReaberturaForaDosEstadosPermitidos() {
        Vistoria vistoria = aguardandoAnalise();

        assertThatThrownBy(vistoria::reabrirParaNovasFotos)
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Esta vistoria não pode ser reaberta para novas fotos neste estado.");
        assertThat(vistoria.getStatus()).isEqualTo(VistoriaStatus.AGUARDANDO_IA);
    }

    @Test
    void deveRegistrarRelatorioFormalizadoUmaUnicaVez() {
        Vistoria vistoria = new Vistoria();
        vistoria.setStatus(VistoriaStatus.REVISAO_PENDENTE);
        vistoria.disponibilizarRelatorio(CONCLUIDA_EM);

        vistoria.registrarRelatorioFormalizado("uploads/relatorios/vistoria-1-sha.pdf", "a".repeat(64));
        assertThat(vistoria.getRelatorioPdfPath()).isEqualTo("uploads/relatorios/vistoria-1-sha.pdf");
        assertThat(vistoria.getRelatorioPdfSha256()).isEqualTo("a".repeat(64));

        assertThatThrownBy(() -> vistoria.registrarRelatorioFormalizado("outro.pdf", "b".repeat(64)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Relatório formalizado já possui PDF registrado.");
    }

    private Vistoria aguardandoAnalise() {
        Vistoria vistoria = new Vistoria();
        vistoria.setStatus(VistoriaStatus.AGUARDANDO_IA);
        return vistoria;
    }
}
