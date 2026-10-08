package br.com.vistoriapredial.vistoria.persistence;

import br.com.vistoriapredial.vistoria.domain.ImagemVistoria;
import br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.domain.Pageable;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ImagemVistoriaRepository extends JpaRepository<ImagemVistoria, Long> {

    List<ImagemVistoria> findByStatusAnalise(StatusAnaliseImagem statusAnalise);

    List<ImagemVistoria> findByStatusAnalise(StatusAnaliseImagem statusAnalise, Pageable pageable);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update ImagemVistoria i set i.statusAnalise = br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem.PROCESSANDO "
            + "where i.id = :id and i.statusAnalise in ("
            + "br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem.PENDENTE, "
            + "br.com.vistoriapredial.vistoria.domain.StatusAnaliseImagem.FALHOU)")
    int reivindicarParaProcessamento(@Param("id") Long id);
}
