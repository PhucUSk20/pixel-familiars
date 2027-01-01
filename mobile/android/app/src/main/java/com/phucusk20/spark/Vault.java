package com.phucusk20.spark;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Keeps the paired Mac, encrypted with a key that never leaves the Android Keystore. */
final class Vault {
    private static final String ALIAS = "spark-link";
    private static final String MODE = "AES/GCM/NoPadding";
    private final SharedPreferences preferences;

    Vault(Context context) {
        preferences = context.getSharedPreferences("spark-link", Context.MODE_PRIVATE);
    }

    /** Whether there is a Mac at all, without reading its key. */
    boolean knows() {
        return preferences.contains("mac");
    }

    private static KeyStore store() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        return store;
    }

    private static SecretKey key() throws Exception {
        SecretKey known = (SecretKey) store().getKey(ALIAS, null);
        if (known != null) return known;
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build());
        return generator.generateKey();
    }

    void save(String value) throws Exception {
        Cipher cipher = Cipher.getInstance(MODE);
        cipher.init(Cipher.ENCRYPT_MODE, key());
        byte[] data = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
        String saved = Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(data, Base64.NO_WRAP);
        if (!preferences.edit().putString("mac", saved).commit()) throw new GeneralSecurityException("Not saved");
    }

    /** Null when nothing is saved, or when the data came from a backup of another phone. */
    String load() throws Exception {
        String saved = preferences.getString("mac", null);
        if (saved == null) return null;
        SecretKey key = (SecretKey) store().getKey(ALIAS, null);
        String[] parts = saved.split(":");
        if (key != null && parts.length == 2) {
            try {
                Cipher cipher = Cipher.getInstance(MODE);
                cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP)));
                return new String(cipher.doFinal(Base64.decode(parts[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
            } catch (GeneralSecurityException | IllegalArgumentException unreadable) {
                // Falls through: it can never be read again.
            }
        }
        forget();
        return null;
    }

    void forget() throws Exception {
        preferences.edit().remove("mac").commit();
        store().deleteEntry(ALIAS);
    }
}
