package br.com.vistoriapredial.storage;

import org.springframework.web.multipart.MultipartFile;

/**
 * Contrato para persistência de arquivos de foto de vistoria.
 *
 * <p>A implementação padrão em desenvolvimento utiliza o sistema de arquivos
 * local. Em produção, pode ser substituída por uma implementação OCI Object
 * Storage sem alterar o código dos Services que a consomem.</p>
 */
public interface StorageService {

    /**
     * Armazena o arquivo recebido e retorna o caminho relativo acessível.
     *
     * @param file     arquivo de imagem enviado pelo cliente
     * @param fileName nome de destino do arquivo (sem diretório)
     * @return caminho relativo ao diretório de uploads (ex: {@code "uploads/1_cozinha.jpg"})
     * @throws StorageException quando a gravação falha por motivo de I/O
     */
    String store(MultipartFile file, String fileName);

    /**
     * Armazena um array de bytes (ex: PDF gerado) e retorna o caminho relativo acessível.
     *
     * @param conteudo bytes do arquivo
     * @param fileName nome ou caminho de destino (ex: {@code "relatorios/vistoria-1-abc.pdf"})
     * @return caminho relativo ao diretório de uploads
     * @throws StorageException quando a gravação falha por motivo de I/O
     */
    String storeBytes(byte[] conteudo, String fileName);

    /**
     * Carrega um arquivo previamente persistido sem expor seu caminho físico.
     *
     * @param relativePath caminho opaco retornado por {@link #store}
     * @return conteúdo, tipo controlado e tamanho do arquivo
     */
    StoredFile load(String relativePath);

    /**
     * Exclui um arquivo previamente armazenado.
     *
     * @param relativePath caminho relativo retornado por {@link #store}
     */
    void delete(String relativePath);
}
