package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.vistoria.application.playbook.EntradaPlaybook;
import br.com.vistoriapredial.vistoria.application.playbook.PlaybookVerificacao;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.List;

/**
 * Catálogo estático de verificação (perguntas, como conferir, opções e pedido). Não contém dado de usuário:
 * é o mesmo para todos, por isso pode ser guardado em cache e revalidado por ETag (a versão identifica o conteúdo).
 */
@RestController
@RequestMapping("/api/catalogo")
public class PlaybookController {

    public record PlaybookResponse(String versao, List<EntradaPlaybook> entradas) { }

    private final PlaybookVerificacao playbook;

    public PlaybookController(PlaybookVerificacao playbook) {
        this.playbook = playbook;
    }

    @GetMapping("/verificacao")
    public ResponseEntity<PlaybookResponse> verificacao() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePrivate())
                .eTag("\"" + playbook.versao() + "\"")
                .body(new PlaybookResponse(playbook.versao(), playbook.entradas()));
    }
}
