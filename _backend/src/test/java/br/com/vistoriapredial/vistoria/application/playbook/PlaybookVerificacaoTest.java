package br.com.vistoriapredial.vistoria.application.playbook;

import br.com.vistoriapredial.vistoria.application.review.DecisaoRevisao;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.domain.TipoDefeito;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DisplayName("Playbook de verificação por defeito e elemento")
class PlaybookVerificacaoTest {

    private final PlaybookVerificacao playbook = new PlaybookVerificacao(new ObjectMapper());

    @ParameterizedTest
    @EnumSource(TipoDefeito.class)
    @DisplayName("Todo tipo de defeito tem entrada própria: nunca cai em texto genérico de verdade")
    void todoTipoDeDefeitoTemEntradaPropria(TipoDefeito defeito) {
        assertThat(playbook.entradas())
                .anySatisfy(e -> {
                    assertThat(e.defeito()).isEqualTo(defeito);
                    assertThat(e.elemento()).isNull();
                });
    }

    @Test
    @DisplayName("Toda combinação defeito x elemento resolve para alguma entrada")
    void todaCombinacaoResolve() {
        for (TipoDefeito d : TipoDefeito.values()) {
            for (ElementoInspecao e : ElementoInspecao.values()) {
                assertThat(playbook.resolver(d, e)).as("%s x %s", d, e).isNotNull();
            }
        }
        assertThat(playbook.resolver(null, null)).isNotNull();
    }

    @Test
    @DisplayName("Limites de tamanho e forma cabem no chip e na bolha do celular")
    void limitesDeTamanhoEForma() {
        assertThat(playbook.entradas()).isNotEmpty();
        for (EntradaPlaybook e : playbook.entradas()) {
            String id = e.defeito() + "/" + e.elemento();
            assertThat(e.pergunta()).as("pergunta " + id).hasSizeLessThanOrEqualTo(140).endsWith("?");
            assertThat(e.comoConferir()).as("comoConferir " + id).isNotBlank().hasSizeLessThanOrEqualTo(160);
            assertThat(e.porQueImporta()).as("porQueImporta " + id).isNotBlank().hasSizeLessThanOrEqualTo(200);
            assertThat(e.pedido()).as("pedido " + id).contains("{ambiente}").startsWith("Solicitar");
            assertThat(e.opcoes()).as("opcoes " + id).hasSizeBetween(3, 5);
            for (OpcaoPlaybook o : e.opcoes()) {
                assertThat(o.rotulo()).as("rotulo " + id).isNotBlank().hasSizeLessThanOrEqualTo(30);
                assertThat(o.contexto()).as("contexto " + id).isNotBlank().hasSizeLessThanOrEqualTo(120);
            }
            List<DecisaoRevisao> decisoes = e.opcoes().stream().map(OpcaoPlaybook::decisao).toList();
            assertThat(decisoes).as("decisões " + id).contains(DecisaoRevisao.CONCORDO, DecisaoRevisao.CONTESTO);
            assertThat(decisoes).as("sem decisão de sistema " + id)
                    .doesNotContain(DecisaoRevisao.CONFIRMADO, DecisaoRevisao.CORRIGIDO, DecisaoRevisao.REJEITADO);
        }
    }

    @Test
    @DisplayName("Entrada específica do elemento vence a genérica do defeito")
    void especificoVenceGenerico() {
        EntradaPlaybook box = playbook.resolver(TipoDefeito.UMIDADE_MOFO, ElementoInspecao.BOX_VEDACAO);
        assertThat(box.elemento()).isEqualTo(ElementoInspecao.BOX_VEDACAO);
        assertThat(box.pergunta()).containsIgnoringCase("box");

        EntradaPlaybook porta = playbook.resolver(TipoDefeito.UMIDADE_MOFO, ElementoInspecao.PORTA);
        assertThat(porta.elemento()).isNull();
        assertThat(porta.defeito()).isEqualTo(TipoDefeito.UMIDADE_MOFO);
    }

    @Test
    @DisplayName("Defeito desconhecido cai na entrada global, não em null")
    void entradaGlobalParaDesconhecido() {
        EntradaPlaybook global = playbook.resolver(null, ElementoInspecao.PORTA);
        assertThat(global.defeito()).isNull();
        assertThat(global.elemento()).isNull();
    }

    @Test
    @DisplayName("Mantém exatamente os textos já em produção para umidade e fissura")
    void preservaTextosLegados() {
        EntradaPlaybook umidade = playbook.resolver(TipoDefeito.UMIDADE_MOFO, ElementoInspecao.PORTA);
        assertThat(umidade.pergunta()).isEqualTo("Encoste a mão na área marcada{em_elemento}: está úmida ou só escurecida?");
        assertThat(umidade.opcoes()).extracting(OpcaoPlaybook::rotulo)
                .containsExactly("Está úmida", "Só escurecida", "Não é mancha");

        EntradaPlaybook fissura = playbook.resolver(TipoDefeito.TRINCA_FISSURA, ElementoInspecao.PORTA);
        assertThat(fissura.pergunta()).isEqualTo("Olhe de perto a área marcada{em_elemento}: a fissura está como aparece na foto?");
        assertThat(fissura.opcoes()).extracting(OpcaoPlaybook::rotulo)
                .containsExactly("Confirmo, está assim", "É só marca ou sujeira", "É só na pintura");
    }

    @Test
    @DisplayName("Substitui {ambiente}, {elemento} e {em_elemento}; elemento desconhecido some sem sobrar chave")
    void resolveTextoSubstituiTokens() {
        assertThat(PlaybookVerificacao.resolverTexto("Reparar{em_elemento} no ambiente {ambiente}.", "Sala", ElementoInspecao.PAREDES))
                .isEqualTo("Reparar nas paredes no ambiente Sala.");
        assertThat(PlaybookVerificacao.resolverTexto("Reparar{em_elemento} no ambiente {ambiente}.", "Sala", ElementoInspecao.OUTRO))
                .isEqualTo("Reparar no ambiente Sala.");
        assertThat(PlaybookVerificacao.resolverTexto("Reparar{em_elemento} no ambiente {ambiente}.", null, null))
                .isEqualTo("Reparar no ambiente.");
        assertThat(PlaybookVerificacao.resolverTexto("Trocar {elemento}.", "Sala", ElementoInspecao.JANELA_ESQUADRIA))
                .isEqualTo("Trocar janela.");
    }

    @Test
    @DisplayName("Os pedidos não escolhem artigo para o nome do ambiente (gênero desconhecido)")
    void pedidosNaoUsamArtigoComONomeDoAmbiente() {
        for (EntradaPlaybook e : playbook.entradas()) {
            assertThat(e.pedido()).as("pedido " + e.defeito() + "/" + e.elemento())
                    .doesNotContainPattern("\\b(na|da|a|o|no|do) \\{ambiente\\}")
                    .contains("ambiente {ambiente}");
        }
    }

    @Test
    @DisplayName("JSON inválido derruba a inicialização em vez de servir conversa quebrada")
    void jsonInvalidoFalhaRapido() {
        var invalido = new ByteArrayInputStream("{\"versao\":\"pb-x\",\"entradas\":[{\"defeito\":\"UMIDADE_MOFO\"}]}"
                .getBytes(StandardCharsets.UTF_8));
        assertThatThrownBy(() -> new PlaybookVerificacao(new ObjectMapper(), invalido))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    @DisplayName("Expõe versão do playbook para rodapé e rastreabilidade")
    void expoeVersao() {
        assertThat(playbook.versao()).isEqualTo("pb-1");
    }

    @Test
    @DisplayName("todo elemento conhecido usa a preposição contraída, sem \"em\" solto")
    void todoElementoConhecidoTemPreposicaoContraidaSemEmSolto() {
        for (var elemento : ElementoInspecao.values()) {
            String frase = PlaybookVerificacao.resolverTexto("Olhe{em_elemento}.", "Sala", elemento);
            if (elemento == ElementoInspecao.OUTRO) {
                assertThat(frase).isEqualTo("Olhe.");
            } else {
                assertThat(frase).matches("Olhe (no|na|nos|nas) .+\\.").doesNotContain(" em ");
            }
        }
        assertThat(PlaybookVerificacao.resolverTexto("Olhe{em_elemento}.", "Sala",
                ElementoInspecao.PISO_RODAPE)).isEqualTo("Olhe no piso e no rodapé.");
    }

    @Test
    @DisplayName("perguntas e pedidos não trazem \"em <elemento>\" sem artigo escrito à mão")
    void perguntasEPedidosSemPreposicaoSolta() {
        for (EntradaPlaybook entrada : playbook.entradas()) {
            for (String texto : List.of(entrada.pergunta(), entrada.pedido())) {
                for (ElementoInspecao elemento : ElementoInspecao.values()) {
                    if (elemento == ElementoInspecao.OUTRO) {
                        continue;
                    }
                    assertThat(texto).as(entrada.defeito() + "/" + entrada.elemento())
                            .doesNotContain(" em " + elemento.rotulo().toLowerCase(java.util.Locale.ROOT));
                }
            }
        }
    }
}
