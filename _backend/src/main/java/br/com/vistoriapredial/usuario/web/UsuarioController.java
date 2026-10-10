package br.com.vistoriapredial.usuario.web;

import br.com.vistoriapredial.usuario.application.UsuarioService;
import br.com.vistoriapredial.usuario.application.dto.AuthResponseDto;
import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.usuario.web.dto.AtualizarPerfilRequestDto;
import br.com.vistoriapredial.usuario.web.dto.PerfilResponseDto;
import br.com.vistoriapredial.usuario.web.dto.TrocarSenhaRequestDto;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {

    private final UsuarioRepository usuarioRepository;
    private final UsuarioService usuarioService;

    public UsuarioController(UsuarioRepository usuarioRepository, UsuarioService usuarioService) {
        this.usuarioRepository = usuarioRepository;
        this.usuarioService = usuarioService;
    }

    private Usuario getUsuario(Authentication authentication) {
        return usuarioRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new IllegalStateException("Usuário logado não encontrado"));
    }

    @GetMapping("/me")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<PerfilResponseDto> me(Authentication auth) {
        Usuario usuario = getUsuario(auth);
        return ResponseEntity.ok(new PerfilResponseDto(
                usuario.getId(),
                usuario.getNome(),
                usuario.getEmail(),
                usuario.getAuthProvider(),
                usuario.getCreatedAt()
        ));
    }

    @PutMapping("/me")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<PerfilResponseDto> atualizarPerfil(
            @Valid @RequestBody AtualizarPerfilRequestDto request,
            Authentication auth) {
        Usuario usuario = getUsuario(auth);
        usuario.renomear(request.nome());
        Usuario salvo = usuarioRepository.save(usuario);
        return ResponseEntity.ok(new PerfilResponseDto(
                salvo.getId(),
                salvo.getNome(),
                salvo.getEmail(),
                salvo.getAuthProvider(),
                salvo.getCreatedAt()
        ));
    }

    @PutMapping("/me/senha")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<AuthResponseDto> trocarSenha(
            @Valid @RequestBody TrocarSenhaRequestDto request,
            Authentication auth) {
        Usuario usuario = getUsuario(auth);
        AuthResponseDto response = usuarioService.trocarSenha(usuario, request);
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/me")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<Void> excluirConta(
            @RequestBody(required = false) br.com.vistoriapredial.usuario.web.dto.ExcluirContaRequestDto request,
            Authentication auth) {
        Usuario usuario = getUsuario(auth);
        usuarioService.excluirConta(usuario, request);
        return ResponseEntity.noContent().build();
    }
}
