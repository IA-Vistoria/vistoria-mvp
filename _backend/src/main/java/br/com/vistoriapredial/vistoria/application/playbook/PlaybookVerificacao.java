package br.com.vistoriapredial.vistoria.application.playbook;

import br.com.vistoriapredial.vistoria.application.review.DecisaoRevisao;
import br.com.vistoriapredial.vistoria.domain.ElementoInspecao;
import br.com.vistoriapredial.vistoria.domain.TipoDefeito;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Playbook de verificação: a aplicação (não o modelo) sabe perguntar, orientar a conferência física e redigir o
 * pedido à construtora (AD-014). É um dado versionado em {@code resources/playbook/verificacao-v1.json}; qualquer
 * entrada inválida derruba a inicialização em vez de servir conversa quebrada ao usuário.
 */
@Component
public class PlaybookVerificacao {

    private static final String RECURSO = "playbook/verificacao-v1.json";
    private static final List<DecisaoRevisao> DECISOES_DO_USUARIO =
            List.of(DecisaoRevisao.CONCORDO, DecisaoRevisao.CONTESTO, DecisaoRevisao.CONTEXTO_ADICIONAL);

    private record Chave(TipoDefeito defeito, ElementoInspecao elemento) { }

    private record Documento(String versao, List<EntradaPlaybook> entradas) { }

    private final String versao;
    private final List<EntradaPlaybook> entradas;
    private final Map<Chave, EntradaPlaybook> indice = new HashMap<>();

    @Autowired
    public PlaybookVerificacao(ObjectMapper mapper) {
        this(mapper, recurso());
    }

    PlaybookVerificacao(ObjectMapper mapper, InputStream json) {
        try (json) {
            Documento documento = mapper.readValue(json, Documento.class);
            if (documento == null || documento.versao() == null || documento.versao().isBlank()
                    || documento.entradas() == null || documento.entradas().isEmpty()) {
                throw new IllegalStateException("Playbook de verificação vazio ou sem versão.");
            }
            documento.entradas().forEach(PlaybookVerificacao::validar);
            this.versao = documento.versao();
            this.entradas = List.copyOf(documento.entradas());
            for (EntradaPlaybook entrada : entradas) {
                if (indice.put(new Chave(entrada.defeito(), entrada.elemento()), entrada) != null) {
                    throw new IllegalStateException("Playbook com entrada duplicada: "
                            + entrada.defeito() + "/" + entrada.elemento());
                }
            }
            exigir(null, null);
            for (TipoDefeito defeito : TipoDefeito.values()) {
                exigir(defeito, null);
            }
        } catch (IOException | RuntimeException exception) {
            if (exception instanceof IllegalStateException estado) {
                throw estado;
            }
            throw new IllegalStateException("Playbook de verificação inválido: " + exception.getMessage(), exception);
        }
    }

    private static InputStream recurso() {
        InputStream stream = PlaybookVerificacao.class.getClassLoader().getResourceAsStream(RECURSO);
        if (stream == null) {
            throw new IllegalStateException("Recurso ausente: " + RECURSO);
        }
        return stream;
    }

    public String versao() {
        return versao;
    }

    public List<EntradaPlaybook> entradas() {
        return entradas;
    }

    /** Específica (defeito + elemento) → do defeito → global. Nunca devolve {@code null}. */
    public EntradaPlaybook resolver(TipoDefeito defeito, ElementoInspecao elemento) {
        EntradaPlaybook achada = defeito == null || elemento == null ? null : indice.get(new Chave(defeito, elemento));
        if (achada == null && defeito != null) {
            achada = indice.get(new Chave(defeito, null));
        }
        return achada != null ? achada : indice.get(new Chave(null, null));
    }

    /**
     * Substitui {@code {ambiente}}, {@code {elemento}} (rótulo em minúsculas) e {@code {em_elemento}} (" nas paredes",
     * ou vazio quando o elemento é desconhecido). O modelo traz "no ambiente {ambiente}" (neutro quanto ao gênero do nome); sem ambiente, some o nome.
     */
    public static String resolverTexto(String modelo, String ambiente, ElementoInspecao elemento) {
        boolean conhecido = elemento != null && elemento != ElementoInspecao.OUTRO;
        String rotulo = conhecido ? elemento.rotulo().toLowerCase(Locale.ROOT) : "";
        String texto = modelo
                .replace("{em_elemento}", conhecido ? " " + elemento.comPreposicao() : "")
                .replace("{elemento}", conhecido ? rotulo : "o ponto");
        if (ambiente == null || ambiente.isBlank()) {
            return texto.replace(" {ambiente}", "").replace("{ambiente}", "ambiente");
        }
        return texto.replace("{ambiente}", ambiente.strip());
    }

    private void exigir(TipoDefeito defeito, ElementoInspecao elemento) {
        if (!indice.containsKey(new Chave(defeito, elemento))) {
            throw new IllegalStateException("Playbook sem entrada obrigatória: " + defeito + "/" + elemento);
        }
    }

    private static void validar(EntradaPlaybook e) {
        String id = e.defeito() + "/" + e.elemento();
        require(e.pergunta() != null && e.pergunta().length() <= 140 && e.pergunta().endsWith("?"), "pergunta inválida em " + id);
        require(e.comoConferir() != null && !e.comoConferir().isBlank() && e.comoConferir().length() <= 160, "comoConferir inválido em " + id);
        require(e.porQueImporta() != null && !e.porQueImporta().isBlank() && e.porQueImporta().length() <= 200, "porQueImporta inválido em " + id);
        require(e.pedido() != null && e.pedido().contains("{ambiente}") && e.pedido().startsWith("Solicitar"), "pedido inválido em " + id);
        require(e.opcoes() != null && e.opcoes().size() >= 3 && e.opcoes().size() <= 5, "número de opções inválido em " + id);
        for (OpcaoPlaybook o : e.opcoes()) {
            require(o != null && o.rotulo() != null && !o.rotulo().isBlank() && o.rotulo().length() <= 30, "rótulo inválido em " + id);
            require(o.contexto() != null && !o.contexto().isBlank() && o.contexto().length() <= 120, "contexto inválido em " + id);
            require(o.decisao() != null && DECISOES_DO_USUARIO.contains(o.decisao()), "decisão inválida em " + id);
        }
        require(e.opcoes().stream().anyMatch(o -> o.decisao() == DecisaoRevisao.CONCORDO), "falta opção que confirma em " + id);
        require(e.opcoes().stream().anyMatch(o -> o.decisao() == DecisaoRevisao.CONTESTO), "falta opção que contesta em " + id);
    }

    private static void require(boolean condicao, String mensagem) {
        if (!condicao) {
            throw new IllegalStateException("Playbook inválido: " + mensagem);
        }
    }
}
