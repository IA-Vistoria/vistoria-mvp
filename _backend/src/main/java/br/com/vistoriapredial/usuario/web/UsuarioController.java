package br.com.vistoriapredial.usuario.web;

import br.com.vistoriapredial.usuario.domain.Usuario;
import br.com.vistoriapredial.usuario.persistence.UsuarioRepository;
import br.com.vistoriapredial.usuario.web.dto.AtualizarPerfilRequestDto;
import br.com.vistoriapredial.usuario.web.dto.PerfilResponseDto;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {

    private final UsuarioRepository usuarioRepository;

    public UsuarioController(UsuarioRepository usuarioRepository) {
        this.usuarioRepository = usuarioRepository;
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
}
