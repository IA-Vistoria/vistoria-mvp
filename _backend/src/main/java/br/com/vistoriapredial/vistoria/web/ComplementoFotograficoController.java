package br.com.vistoriapredial.vistoria.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.vistoria.application.ComplementoFotograficoService;
import br.com.vistoriapredial.vistoria.application.analysis.ReferenciaAchado;
import br.com.vistoriapredial.vistoria.application.command.RegistrarComplementoCommand;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/vistorias/{vistoriaId}/complementos")
public class ComplementoFotograficoController {

    private final ComplementoFotograficoService service;
    private final UsuarioRepository usuarioRepository;

    public ComplementoFotograficoController(ComplementoFotograficoService service, UsuarioRepository usuarioRepository) {
        this.service = service;
        this.usuarioRepository = usuarioRepository;
    }

    private Usuario usuario(Authentication auth) {
        return usuarioRepository.findByEmail(auth.getName()).orElseThrow();
    }

    /** 201 na criação; 200 quando a mesma solicitação (UUID + mesma foto) é repetida. */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<ComplementoResponseDto> enviar(
            @PathVariable Long vistoriaId,
            @RequestParam("ambienteId") Long ambienteId,
            @RequestParam("imagemOrigemId") Long imagemOrigemId,
            @RequestParam("indiceAchado") Integer indiceAchado,
            @RequestParam("analiseHash") String analiseHash,
            @RequestParam("version") Long version,
            @RequestParam("solicitacaoId") UUID solicitacaoId,
            @RequestParam("file") MultipartFile file,
            Authentication auth) {
        var resultado = service.enviar(
                vistoriaId,
                usuario(auth),
                new RegistrarComplementoCommand(
                        ambienteId,
                        new ReferenciaAchado(imagemOrigemId, indiceAchado, analiseHash),
                        version,
                        solicitacaoId),
                file);
        return ResponseEntity.status(resultado.criado() ? HttpStatus.CREATED : HttpStatus.OK)
                .body(resultado.complemento());
    }

    @GetMapping
    @PreAuthorize("hasRole('CLIENTE')")
    public List<ComplementoResponseDto> listar(@PathVariable Long vistoriaId, Authentication auth) {
        return service.listar(vistoriaId, usuario(auth));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('CLIENTE')")
    public ComplementoResponseDto consultar(
            @PathVariable Long vistoriaId, @PathVariable UUID id, Authentication auth) {
        return service.consultar(vistoriaId, id, usuario(auth));
    }

    /** Retry explícito de um esclarecimento que falhou; a análise segue em segundo plano. */
    @PostMapping("/{id}/reanalise")
    @PreAuthorize("hasRole('CLIENTE')")
    public ResponseEntity<ComplementoResponseDto> reanalisar(
            @PathVariable Long vistoriaId, @PathVariable UUID id, Authentication auth) {
        return ResponseEntity.accepted().body(service.reanalisar(vistoriaId, id, usuario(auth)));
    }

    public record DispensaRequestDto(Long version) {
    }

    /** "Continuar sem este esclarecimento": só após falha técnica, em rascunho e com a versão atual. */
    @PutMapping("/{id}/dispensa")
    @PreAuthorize("hasRole('CLIENTE')")
    public ComplementoResponseDto dispensar(
            @PathVariable Long vistoriaId,
            @PathVariable UUID id,
            @RequestBody DispensaRequestDto request,
            Authentication auth) {
        return service.dispensar(vistoriaId, id, usuario(auth), request == null ? null : request.version());
    }
}
