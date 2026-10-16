package br.com.vistoriapredial.integration.gemini;

import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.domain.TipoDefeito;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * O código de defeito escolhe a pergunta do playbook na verificação guiada; sem a lista fechada no prompt o
 * Gemini omitia o código e a escolha dependia de inferência por palavras (o prompt do OCI já trazia a lista).
 */
class GeminiVisualContractTest {

    @Test
    @DisplayName("prompt lista todos os códigos de elemento e defeito aceitos")
    void promptListaOsCodigosFechados() {
        for (ElementoInspecao elemento : ElementoInspecao.values()) {
            assertThat(GeminiVisualContract.SYSTEM).contains(elemento.name());
        }
        for (TipoDefeito defeito : TipoDefeito.values()) {
            assertThat(GeminiVisualContract.SYSTEM).contains(defeito.name());
        }
        assertThat(GeminiVisualContract.SYSTEM).contains("LIMPEZA_OBRA").doesNotContain("%s");
    }

    @Test
    @DisplayName("mudança de prompt muda a versão registrada na análise")
    void versaoDoPrompt() {
        assertThat(GeminiVisualContract.PROMPT_VERSION).isEqualTo("gemini-visual-v4");
    }

    @Test
    @DisplayName("em DETALHE o alvo só entra em elementosVisiveis quando está claramente enquadrado")
    void alvoDoDetalheExigeEnquadramentoClaro() {
        assertThat(GeminiVisualContract.SYSTEM)
                .contains("elementoAlvo")
                .contains("claramente enquadrado")
                .contains("não liste elementos que aparecem só ao fundo");
    }
}
