package br.com.vistoriapredial.vistoria.web;

import com.fasterxml.jackson.core.JsonGenerator;
import com.fasterxml.jackson.databind.SerializerProvider;
import com.fasterxml.jackson.databind.ser.std.StdSerializer;

import java.io.IOException;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;

/**
 * As datas da vistoria são gravadas em UTC sem fuso. Na API elas saem com o "Z", para o cliente
 * não precisar adivinhar o fuso. Registros antigos gravados em outro fuso não são regravados.
 */
public class DataUtcSerializer extends StdSerializer<LocalDateTime> {

    public DataUtcSerializer() {
        super(LocalDateTime.class);
    }

    @Override
    public void serialize(LocalDateTime valor, JsonGenerator gerador, SerializerProvider provider) throws IOException {
        gerador.writeString(DateTimeFormatter.ISO_OFFSET_DATE_TIME.format(valor.atOffset(ZoneOffset.UTC)));
    }
}
