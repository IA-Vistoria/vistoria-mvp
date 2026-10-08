package br.com.vistoriapredial.usuario.application;
import org.springframework.beans.factory.annotation.Value; import org.springframework.context.annotation.Profile; import org.springframework.stereotype.Component;
import java.io.*; import java.nio.file.*;
@Component @Profile("test")
public class LocalPasswordMailSender implements PasswordMailSender {
 private final Path mailbox;
 public LocalPasswordMailSender(@Value("${app.password-recovery.mailbox:./build/mailbox}") String mailbox){this.mailbox=Path.of(mailbox);}
 public void send(String email,String link){try{Files.createDirectories(mailbox); Files.writeString(mailbox.resolve("recovery-"+System.nanoTime()+".eml"),"To: "+email+"\n\n"+link);}catch(IOException e){throw new IllegalStateException("Falha ao entregar email",e);}}
}
