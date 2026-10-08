package br.com.vistoriapredial.vistoria.web;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:paginacao-limite;MODE=Oracle;DB_CLOSE_DELAY=-1")
@AutoConfigureMockMvc
class PaginacaoLimiteIntegrationTest extends VistoriaIntegrationSupport {
    @ParameterizedTest
    @ValueSource(ints = {2000, 2001, Integer.MAX_VALUE})
    void preservaTetoDoResolverAnterior(int requestedSize) throws Exception {
        mvc.perform(get("/api/vistorias/minhas").param("size", Integer.toString(requestedSize))
                .header("Authorization", bearer(user())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tamanho").value(2000))
                .andExpect(jsonPath("$.pagina").value(0))
                .andExpect(jsonPath("$.totalElementos").value(0))
                .andExpect(jsonPath("$.content").isEmpty());
    }
}
