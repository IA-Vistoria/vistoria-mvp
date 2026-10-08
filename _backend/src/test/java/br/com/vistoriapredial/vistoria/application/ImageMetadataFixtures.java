package br.com.vistoriapredial.vistoria.application;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.*;
import java.util.Base64;
import java.util.zip.CRC32;

public final class ImageMetadataFixtures {
    private ImageMetadataFixtures() {}
    public static byte[] tiny(String format) {
        if (format.equals("webp")) return Base64.getDecoder().decode(
                "UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA");
        try {
            var out = new ByteArrayOutputStream();
            ImageIO.write(new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB), format, out);
            return out.toByteArray();
        } catch (IOException e) { throw new UncheckedIOException(e); }
    }
    // Metadata only: no image buffer is ever created at these dimensions.
    public static byte[] pngHeader(int width, int height) {
        try {
            var out = new ByteArrayOutputStream(); var data = new DataOutputStream(out);
            data.write(new byte[]{(byte)137,80,78,71,13,10,26,10}); data.writeInt(13);
            var header = new ByteArrayOutputStream(); var fields = new DataOutputStream(header);
            fields.writeBytes("IHDR"); fields.writeInt(width); fields.writeInt(height);
            fields.write(new byte[]{8,2,0,0,0}); byte[] bytes = header.toByteArray();
            var crc = new CRC32(); crc.update(bytes); data.write(bytes); data.writeInt((int)crc.getValue());
            return out.toByteArray();
        } catch (IOException e) { throw new UncheckedIOException(e); }
    }
    public static byte[] jpegHeader(int width, int height) {
        byte[] bytes = tiny("jpg");
        for (int i=0; i<bytes.length-9; i++) {
            if ((bytes[i]&255)==255 && (bytes[i+1]&255)==192) {
                bytes[i+5]=(byte)(height>>8); bytes[i+6]=(byte)height;
                bytes[i+7]=(byte)(width>>8); bytes[i+8]=(byte)width; return bytes;
            }
        }
        throw new AssertionError("JPEG fixture has no SOF0 metadata");
    }
    public static byte[] webpHeader(int width, int height) {
        byte[] b = new byte[30]; byte[] label="RIFF".getBytes(java.nio.charset.StandardCharsets.US_ASCII);
        System.arraycopy(label,0,b,0,4); b[4]=22;
        System.arraycopy("WEBPVP8X".getBytes(java.nio.charset.StandardCharsets.US_ASCII),0,b,8,8); b[16]=10;
        for(int i=0;i<3;i++){ b[24+i]=(byte)((width-1)>>(i*8)); b[27+i]=(byte)((height-1)>>(i*8)); }
        return b;
    }
    public static byte[] webpLosslessHeader(int width, int height) {
        byte[] b = new byte[26];
        System.arraycopy("RIFF".getBytes(java.nio.charset.StandardCharsets.US_ASCII),0,b,0,4); b[4]=18;
        System.arraycopy("WEBPVP8L".getBytes(java.nio.charset.StandardCharsets.US_ASCII),0,b,8,8); b[16]=5; b[20]=0x2f;
        long packed = (width-1L) | ((height-1L) << 14);
        for(int i=0;i<4;i++) b[21+i]=(byte)(packed>>(i*8));
        return b;
    }
}
