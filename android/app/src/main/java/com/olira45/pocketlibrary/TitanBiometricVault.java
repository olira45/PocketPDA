package com.olira45.pocketlibrary;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.ProviderException;
import java.util.concurrent.Executor;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

public final class TitanBiometricVault {
    public interface ResultCallback {
        void onResult(String jsonResult);
    }

    private static final String KEYSTORE_PROVIDER = "AndroidKeyStore";
    private static final String KEY_ALIAS = "pocket_pda_titan_m2_vault_v1";
    private static final String PREFS_NAME = "pocket_pda_titan_vault_v1";
    private static final String KEY_CT = "wrapped_ct_b64";
    private static final String KEY_IV = "wrapped_iv_b64";
    private static final String KEY_STRONGBOX = "wrapped_strongbox";

    private TitanBiometricVault() {}

    public static String getStatusJson(Context ctx) {
        try {
            JSONObject obj = new JSONObject();
            boolean supported = isBiometricSupported(ctx);
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            boolean hasWrappedKey = prefs.contains(KEY_CT) && prefs.contains(KEY_IV);
            boolean strongBoxBacked = prefs.getBoolean(KEY_STRONGBOX, false);

            obj.put("supported", supported);
            obj.put("strongBoxBacked", strongBoxBacked);
            obj.put("hasWrappedKey", hasWrappedKey);
            obj.put("sdkInt", Build.VERSION.SDK_INT);
            return obj.toString();
        } catch (Exception e) {
            return "{\"supported\":false,\"strongBoxBacked\":false,\"hasWrappedKey\":false,\"sdkInt\":" + Build.VERSION.SDK_INT + "}";
        }
    }

    private static boolean isBiometricSupported(Context ctx) {
        if (Build.VERSION.SDK_INT < 28) {
            return false;
        }
        if (Build.VERSION.SDK_INT >= 30) {
            try {
                BiometricManager bm = ctx.getSystemService(BiometricManager.class);
                if (bm != null) {
                    int res = bm.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG);
                    return res == BiometricManager.BIOMETRIC_SUCCESS;
                }
            } catch (Exception ignored) {}
        } else if (Build.VERSION.SDK_INT == 29) {
            try {
                BiometricManager bm = ctx.getSystemService(BiometricManager.class);
                if (bm != null) {
                    @SuppressWarnings("deprecation")
                    int res = bm.canAuthenticate();
                    return res == BiometricManager.BIOMETRIC_SUCCESS;
                }
            } catch (Exception ignored) {}
        }
        PackageManager pm = ctx.getPackageManager();
        return pm != null && pm.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT);
    }

    public static void enrollPassphrase(Activity activity, String passphrase, ResultCallback cb) {
        if (Build.VERSION.SDK_INT < 28) {
            cb.onResult(errJson("Hardware Biometric Vault requires Android 9 (API 28) or higher.", false));
            return;
        }
        if (passphrase == null || passphrase.isEmpty()) {
            cb.onResult(errJson("Passphrase is empty.", false));
            return;
        }
        if (!isBiometricSupported(activity)) {
            cb.onResult(errJson("No enrolled Strong Biometric / Fingerprint found on this device.", false));
            return;
        }

        try {
            boolean strongBoxBacked = generateHardwareKey();
            SecretKey secretKey = loadSecretKey();
            if (secretKey == null) {
                cb.onResult(errJson("Unable to load KeyStore hardware key.", false));
                return;
            }

            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, secretKey);

            Executor executor = mainExecutor();
            BiometricPrompt prompt = new BiometricPrompt.Builder(activity)
                    .setTitle("Seal Vault on Titan M2")
                    .setSubtitle("Confirm your fingerprint to wrap your Vault key in hardware")
                    .setNegativeButton("Cancel", executor, (dialog, which) ->
                            cb.onResult(errJson("Fingerprint enrollment cancelled.", false)))
                    .build();

            CancellationSignal cancel = new CancellationSignal();
            prompt.authenticate(
                    new BiometricPrompt.CryptoObject(cipher),
                    cancel,
                    executor,
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                            try {
                                BiometricPrompt.CryptoObject co = result.getCryptoObject();
                                Cipher authedCipher = co != null ? co.getCipher() : null;
                                if (authedCipher == null) {
                                    cb.onResult(errJson("Biometric crypto handle unavailable.", false));
                                    return;
                                }
                                byte[] ct = authedCipher.doFinal(passphrase.getBytes(StandardCharsets.UTF_8));
                                byte[] iv = authedCipher.getIV();

                                SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                                prefs.edit()
                                        .putString(KEY_CT, Base64.encodeToString(ct, Base64.NO_WRAP))
                                        .putString(KEY_IV, Base64.encodeToString(iv, Base64.NO_WRAP))
                                        .putBoolean(KEY_STRONGBOX, strongBoxBacked)
                                        .apply();

                                JSONObject ok = new JSONObject();
                                ok.put("ok", true);
                                ok.put("strongBoxBacked", strongBoxBacked);
                                cb.onResult(ok.toString());
                            } catch (Exception e) {
                                cb.onResult(errJson("Hardware encryption failed: " + e.getMessage(), false));
                            }
                        }

                        @Override
                        public void onAuthenticationError(int errorCode, CharSequence errString) {
                            cb.onResult(errJson(errString != null ? errString.toString() : "Biometric error", false));
                        }

                        @Override
                        public void onAuthenticationFailed() {
                            // System handles retry toast until error or cancel
                        }
                    }
            );
        } catch (Exception e) {
            cb.onResult(errJson("Unable to start Titan M2 biometric enrollment: " + e.getMessage(), false));
        }
    }

    public static void unlockPassphrase(Activity activity, ResultCallback cb) {
        if (Build.VERSION.SDK_INT < 28) {
            cb.onResult(errJson("Hardware Biometric Vault requires Android 9 (API 28) or higher.", false));
            return;
        }
        SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String ctB64 = prefs.getString(KEY_CT, null);
        String ivB64 = prefs.getString(KEY_IV, null);
        boolean strongBoxBacked = prefs.getBoolean(KEY_STRONGBOX, false);

        if (ctB64 == null || ivB64 == null) {
            cb.onResult(errJson("No hardware-wrapped Vault key stored yet.", false));
            return;
        }

        try {
            SecretKey secretKey = loadSecretKey();
            if (secretKey == null) {
                clearWrappedKey(activity);
                cb.onResult(errJson("Hardware key missing from KeyStore.", true));
                return;
            }

            byte[] ct = Base64.decode(ctB64, Base64.NO_WRAP);
            byte[] iv = Base64.decode(ivB64, Base64.NO_WRAP);

            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, secretKey, new GCMParameterSpec(128, iv));

            Executor executor = mainExecutor();
            BiometricPrompt prompt = new BiometricPrompt.Builder(activity)
                    .setTitle("Unlock Pocket PDA Vault")
                    .setSubtitle(strongBoxBacked ? "Titan M2 StrongBox Hardware Key" : "Hardware TEE Biometric Key")
                    .setNegativeButton("Use Passphrase", executor, (dialog, which) ->
                            cb.onResult(errJson("Switched to manual passphrase.", false)))
                    .build();

            CancellationSignal cancel = new CancellationSignal();
            prompt.authenticate(
                    new BiometricPrompt.CryptoObject(cipher),
                    cancel,
                    executor,
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                            try {
                                BiometricPrompt.CryptoObject co = result.getCryptoObject();
                                Cipher authedCipher = co != null ? co.getCipher() : null;
                                if (authedCipher == null) {
                                    cb.onResult(errJson("Biometric cipher unavailable.", false));
                                    return;
                                }
                                byte[] plainBytes = authedCipher.doFinal(ct);
                                String recovered = new String(plainBytes, StandardCharsets.UTF_8);

                                JSONObject ok = new JSONObject();
                                ok.put("ok", true);
                                ok.put("passphrase", recovered);
                                ok.put("strongBoxBacked", strongBoxBacked);
                                cb.onResult(ok.toString());
                            } catch (Exception e) {
                                cb.onResult(errJson("Decryption failed: " + e.getMessage(), false));
                            }
                        }

                        @Override
                        public void onAuthenticationError(int errorCode, CharSequence errString) {
                            cb.onResult(errJson(errString != null ? errString.toString() : "Biometric unlock cancelled.", false));
                        }
                    }
            );
        } catch (KeyPermanentlyInvalidatedException inv) {
            clearWrappedKey(activity);
            cb.onResult(errJson("Biometrics changed on this device; hardware Vault key was invalidated. Unlock with passphrase and re-seal.", true));
        } catch (Exception e) {
            cb.onResult(errJson("Biometric unlock failed: " + e.getMessage(), false));
        }
    }

    public static void clearWrappedKey(Context ctx) {
        try {
            ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .remove(KEY_CT)
                    .remove(KEY_IV)
                    .remove(KEY_STRONGBOX)
                    .apply();
        } catch (Exception ignored) {}
        try {
            KeyStore ks = KeyStore.getInstance(KEYSTORE_PROVIDER);
            ks.load(null);
            if (ks.containsAlias(KEY_ALIAS)) {
                ks.deleteEntry(KEY_ALIAS);
            }
        } catch (Exception ignored) {}
    }

    @SuppressWarnings("deprecation")
    private static boolean generateHardwareKey() throws Exception {
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE_PROVIDER);
        try {
            KeyGenParameterSpec.Builder strongBuilder = buildSpecBuilder(true);
            kg.init(strongBuilder.build());
            kg.generateKey();
            return true;
        } catch (ProviderException strongErr) {
            KeyGenParameterSpec.Builder teeBuilder = buildSpecBuilder(false);
            kg.init(teeBuilder.build());
            kg.generateKey();
            return false;
        } catch (Exception fallbackErr) {
            KeyGenParameterSpec.Builder teeBuilder = buildSpecBuilder(false);
            kg.init(teeBuilder.build());
            kg.generateKey();
            return false;
        }
    }

    @SuppressWarnings("deprecation")
    private static KeyGenParameterSpec.Builder buildSpecBuilder(boolean useStrongBox) {
        KeyGenParameterSpec.Builder b = new KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
        )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setUserAuthenticationRequired(true)
                .setInvalidatedByBiometricEnrollment(true);

        if (Build.VERSION.SDK_INT >= 30) {
            b.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
        } else {
            b.setUserAuthenticationValidityDurationSeconds(-1);
        }
        if (Build.VERSION.SDK_INT >= 28) {
            b.setIsStrongBoxBacked(useStrongBox);
        }
        return b;
    }

    private static SecretKey loadSecretKey() throws Exception {
        KeyStore ks = KeyStore.getInstance(KEYSTORE_PROVIDER);
        ks.load(null);
        return (SecretKey) ks.getKey(KEY_ALIAS, null);
    }

    private static Executor mainExecutor() {
        Handler h = new Handler(Looper.getMainLooper());
        return h::post;
    }

    private static String errJson(String msg, boolean invalidated) {
        try {
            return new JSONObject()
                    .put("ok", false)
                    .put("error", msg)
                    .put("invalidated", invalidated)
                    .toString();
        } catch (Exception e) {
            return "{\"ok\":false,\"invalidated\":" + invalidated + "}";
        }
    }
}
