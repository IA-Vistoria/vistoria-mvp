package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.vistoria.application.CapacidadesCapturaService;
import br.com.vistoriapredial.vistoria.application.VistoriaService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/vistorias")
public class CapacidadesCapturaController {

    public record CapacidadesCapturaResponseDto(boolean complementoFotografico) {
    }

    private final CapacidadesCapturaService capacidades;
    private final VistoriaService vistoriaService;
    private final UsuarioRepository usuarioRepository;

    public CapacidadesCapturaController(
            CapacidadesCapturaService capacidades,
            VistoriaService vistoriaService,
            UsuarioRepository usuarioRepository) {
        this.capacidades = capacidades;
        this.vistoriaService = vistoriaService;
        this.usuarioRepository = usuarioRepository;
    }

    /** Só revela capacidades de uma vistoria do próprio cliente; nada de configuração ou segredo. */
    @GetMapping("/{vistoriaId}/capacidades")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<CapacidadesCapturaResponseDto> consultar(Authentication auth, @PathVariable Long vistoriaId) {
        Usuario cliente = usuarioRepository.findByEmail(auth.getName()).orElseThrow();
        vistoriaService.buscarVistoria(vistoriaId, cliente);
        return ResponseEntity.ok(new CapacidadesCapturaResponseDto(capacidades.complementoFotografico()));
    }
}
