package com.olira45.pocketlibrary;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbManager;
import android.net.Uri;
import android.nfc.NdefMessage;
import android.nfc.NdefRecord;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.nfc.tech.Ndef;
import android.nfc.tech.NdefFormatable;
import android.os.Build;
import android.os.Parcelable;
import android.provider.DocumentsContract;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Locale;

public class NfcAndUsbHub {
    public interface NfcEventCallback {
        void onTagWritten(String reqId, String jsonResult);
        void onTagRead(String jsonResult);
    }

    private static final String OTG_PREFS = "pocket_pda_otg_v1";
    private static final String KEY_TREE_URI = "saved_ark_tree_uri";

    private String armedReqId = null;
    private String armedUriPayload = null;

    // =========================================================================
    // NFC TAP-TO-TRANSFORM
    // =========================================================================

    public static String getNfcStatusJson(Context ctx) {
        try {
            NfcAdapter adapter = NfcAdapter.getDefaultAdapter(ctx);
            JSONObject obj = new JSONObject();
            obj.put("available", adapter != null);
            obj.put("enabled", adapter != null && adapter.isEnabled());
            return obj.toString();
        } catch (Exception e) {
            return "{\"available\":false,\"enabled\":false}";
        }
    }

    public void enableForegroundDispatch(Activity activity) {
        try {
            NfcAdapter adapter = NfcAdapter.getDefaultAdapter(activity);
            if (adapter == null || !adapter.isEnabled()) return;
            Intent intent = new Intent(activity, activity.getClass()).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
            int flags = Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
            PendingIntent pi = PendingIntent.getActivity(activity, 0, intent, flags);
            adapter.enableForegroundDispatch(activity, pi, null, null);
        } catch (Exception ignored) {}
    }

    public void disableForegroundDispatch(Activity activity) {
        try {
            NfcAdapter adapter = NfcAdapter.getDefaultAdapter(activity);
            if (adapter != null) {
                adapter.disableForegroundDispatch(activity);
            }
        } catch (Exception ignored) {}
    }

    public synchronized void armWrite(String reqId, String uriPayload) {
        this.armedReqId = reqId;
        this.armedUriPayload = uriPayload;
    }

    public synchronized void cancelWrite() {
        this.armedReqId = null;
        this.armedUriPayload = null;
    }

    @SuppressWarnings("deprecation")
    public boolean handleNfcIntent(Intent intent, NfcEventCallback cb) {
        if (intent == null) return false;
        String action = intent.getAction();
        boolean isNfcAction = NfcAdapter.ACTION_NDEF_DISCOVERED.equals(action)
                || NfcAdapter.ACTION_TECH_DISCOVERED.equals(action)
                || NfcAdapter.ACTION_TAG_DISCOVERED.equals(action);
        if (!isNfcAction && intent.getParcelableExtra(NfcAdapter.EXTRA_TAG) == null) {
            return false;
        }

        Tag tag = intent.getParcelableExtra(NfcAdapter.EXTRA_TAG);
        String pendingReqId;
        String pendingUri;
        synchronized (this) {
            pendingReqId = armedReqId;
            pendingUri = armedUriPayload;
        }

        // Write mode if user armed NFC tag encoding
        if (pendingReqId != null && pendingUri != null && tag != null) {
            synchronized (this) {
                armedReqId = null;
                armedUriPayload = null;
            }
            String writeRes = writeUriToTag(tag, pendingUri);
            if (cb != null) cb.onTagWritten(pendingReqId, writeRes);
            return true;
        }

        // Read mode
        try {
            Parcelable[] rawMsgs = intent.getParcelableArrayExtra(NfcAdapter.EXTRA_NDEF_MESSAGES);
            String firstUri = "";
            String firstText = "";
            if (rawMsgs != null) {
                for (Parcelable p : rawMsgs) {
                    if (!(p instanceof NdefMessage)) continue;
                    NdefMessage msg = (NdefMessage) p;
                    for (NdefRecord rec : msg.getRecords()) {
                        Uri parsedUri = rec.toUri();
                        if (parsedUri != null && firstUri.isEmpty()) {
                            firstUri = parsedUri.toString();
                        }
                        if (rec.getTnf() == NdefRecord.TNF_WELL_KNOWN && Arrays.equals(rec.getType(), NdefRecord.RTD_TEXT)) {
                            String txt = decodeTextRecord(rec.getPayload());
                            if (!txt.isEmpty() && firstText.isEmpty()) {
                                firstText = txt;
                            }
                        }
                    }
                }
            }
            String candidate = !firstUri.isEmpty() ? firstUri : firstText;
            String target = parseTransformTarget(candidate);
            if (target == null && intent.getData() != null) {
                target = parseTransformTarget(intent.getData().toString());
            }

            JSONObject ev = new JSONObject();
            ev.put("uri", firstUri);
            ev.put("target", target != null ? target : "");
            ev.put("rawText", candidate);
            if (cb != null) cb.onTagRead(ev.toString());
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    @SuppressWarnings("deprecation")
    public static String extractTransformTargetFromIntent(Intent intent) {
        if (intent == null) return null;
        Uri data = intent.getData();
        if (data != null && "pocketpda".equals(data.getScheme())) {
            String fromUri = parseTransformTarget(data.toString());
            if (fromUri != null) return fromUri;
        }
        String action = intent.getAction();
        if (NfcAdapter.ACTION_NDEF_DISCOVERED.equals(action) || NfcAdapter.ACTION_TAG_DISCOVERED.equals(action)) {
            Parcelable[] rawMsgs = intent.getParcelableArrayExtra(NfcAdapter.EXTRA_NDEF_MESSAGES);
            if (rawMsgs != null) {
                for (Parcelable p : rawMsgs) {
                    if (!(p instanceof NdefMessage)) continue;
                    for (NdefRecord rec : ((NdefMessage) p).getRecords()) {
                        Uri u = rec.toUri();
                        if (u != null) {
                            String t = parseTransformTarget(u.toString());
                            if (t != null) return t;
                        }
                        if (rec.getTnf() == NdefRecord.TNF_WELL_KNOWN && Arrays.equals(rec.getType(), NdefRecord.RTD_TEXT)) {
                            String t = parseTransformTarget(decodeTextRecord(rec.getPayload()));
                            if (t != null) return t;
                        }
                    }
                }
            }
        }
        return null;
    }

    private static String parseTransformTarget(String raw) {
        if (raw == null || raw.isEmpty()) return null;
        String trimmed = raw.trim();
        try {
            Uri u = Uri.parse(trimmed);
            if ("pocketpda".equalsIgnoreCase(u.getScheme())) {
                String host = u.getHost() != null ? u.getHost().toLowerCase(Locale.ROOT) : "";
                if ("transform".equals(host)) {
                    String path = u.getPath() != null ? u.getPath().replaceAll("^/+|/+$", "").toLowerCase(Locale.ROOT) : "";
                    String sanitized = path.replaceAll("[^a-z0-9_-]", "");
                    if (!sanitized.isEmpty()) return sanitized;
                }
            }
        } catch (Exception ignored) {}
        return null;
    }

    private static String decodeTextRecord(byte[] payload) {
        if (payload == null || payload.length < 2) return "";
        try {
            int status = payload[0] & 0xFF;
            boolean utf16 = (status & 0x80) != 0;
            int langLen = status & 0x3F;
            if (1 + langLen > payload.length) return "";
            return new String(
                    payload,
                    1 + langLen,
                    payload.length - 1 - langLen,
                    utf16 ? StandardCharsets.UTF_16 : StandardCharsets.UTF_8
            );
        } catch (Exception e) {
            return "";
        }
    }

    private static String writeUriToTag(Tag tag, String uriPayload) {
        try {
            NdefMessage msg = new NdefMessage(new NdefRecord[]{NdefRecord.createUri(uriPayload)});
            Ndef ndef = Ndef.get(tag);
            if (ndef != null) {
                try {
                    ndef.connect();
                    if (!ndef.isWritable()) {
                        return nfcErr("NFC tag is read-only.");
                    }
                    int maxSize = ndef.getMaxSize();
                    int size = msg.toByteArray().length;
                    if (size > maxSize) {
                        return nfcErr("Payload (" + size + " B) exceeds tag capacity (" + maxSize + " B).");
                    }
                    ndef.writeNdefMessage(msg);
                    JSONObject ok = new JSONObject();
                    ok.put("ok", true);
                    ok.put("uri", uriPayload);
                    ok.put("tech", "NDEF");
                    return ok.toString();
                } finally {
                    try { ndef.close(); } catch (Exception ignored) {}
                }
            }
            NdefFormatable fmt = NdefFormatable.get(tag);
            if (fmt != null) {
                try {
                    fmt.connect();
                    fmt.format(msg);
                    JSONObject ok = new JSONObject();
                    ok.put("ok", true);
                    ok.put("uri", uriPayload);
                    ok.put("tech", "NdefFormatable");
                    return ok.toString();
                } finally {
                    try { fmt.close(); } catch (Exception ignored) {}
                }
            }
            return nfcErr("Tag does not support NDEF formatting.");
        } catch (Exception e) {
            return nfcErr("NFC write failed: " + e.getMessage());
        }
    }

    private static String nfcErr(String msg) {
        try {
            return new JSONObject().put("ok", false).put("error", msg).toString();
        } catch (Exception e) {
            return "{\"ok\":false}";
        }
    }

    // =========================================================================
    // USB-C OTG ARK HANDSHAKE (UsbManager + SAF DocumentsContract)
    // =========================================================================

    public static String getUsbDevicesJson(Context ctx) {
        try {
            UsbManager usbMgr = (UsbManager) ctx.getApplicationContext().getSystemService(Context.USB_SERVICE);
            JSONArray devicesArr = new JSONArray();
            if (usbMgr != null) {
                HashMap<String, UsbDevice> map = usbMgr.getDeviceList();
                if (map != null) {
                    for (UsbDevice dev : map.values()) {
                        JSONObject d = new JSONObject();
                        d.put("productName", dev.getProductName() != null ? dev.getProductName() : dev.getDeviceName());
                        d.put("manufacturerName", dev.getManufacturerName() != null ? dev.getManufacturerName() : "USB Device");
                        d.put("vendorId", dev.getVendorId());
                        d.put("productId", dev.getProductId());
                        d.put("deviceClass", dev.getDeviceClass());
                        d.put("interfaceCount", dev.getInterfaceCount());
                        devicesArr.put(d);
                    }
                }
            }
            SharedPreferences prefs = ctx.getSharedPreferences(OTG_PREFS, Context.MODE_PRIVATE);
            String savedTreeUri = prefs.getString(KEY_TREE_URI, "");

            JSONObject out = new JSONObject();
            out.put("count", devicesArr.length());
            out.put("devices", devicesArr);
            out.put("savedTreeUri", savedTreeUri != null ? savedTreeUri : "");
            return out.toString();
        } catch (Exception e) {
            return "{\"count\":0,\"devices\":[],\"savedTreeUri\":\"\"}";
        }
    }

    public static Intent createOpenTreeIntent() {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(
                Intent.FLAG_GRANT_READ_URI_PERMISSION
                        | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                        | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
                        | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
        );
        return intent;
    }

    public static String handleTreePicked(Context ctx, Intent data) {
        if (data == null || data.getData() == null) {
            return nfcErr("Folder selection cancelled.");
        }
        Uri treeUri = data.getData();
        ContentResolver cr = ctx.getContentResolver();
        try {
            cr.takePersistableUriPermission(
                    treeUri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
            );
        } catch (Exception ignored) {
            try {
                cr.takePersistableUriPermission(treeUri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } catch (Exception ignored2) {}
        }

        ctx.getSharedPreferences(OTG_PREFS, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_TREE_URI, treeUri.toString())
                .apply();

        int fileCount = 0;
        boolean hasPocketPdaFolder = false;
        JSONArray arkFiles = new JSONArray();

        try {
            Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(
                    treeUri,
                    DocumentsContract.getTreeDocumentId(treeUri)
            );
            String[] projection = new String[]{
                    DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                    DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                    DocumentsContract.Document.COLUMN_MIME_TYPE
            };
            try (Cursor cursor = cr.query(childrenUri, projection, null, null, null)) {
                if (cursor != null) {
                    while (cursor.moveToNext()) {
                        fileCount++;
                        String name = cursor.getString(1);
                        String mime = cursor.getString(2);
                        String low = name != null ? name.toLowerCase(Locale.ROOT) : "";
                        if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mime) && low.contains("pocket")) {
                            hasPocketPdaFolder = true;
                        }
                        if (low.endsWith(".ark.json") || low.endsWith(".ark") || low.contains("pocket-pda-ark")) {
                            arkFiles.put(name);
                        }
                    }
                }
            }
        } catch (Exception ignored) {}

        try {
            JSONObject out = new JSONObject();
            out.put("ok", true);
            out.put("treeUri", treeUri.toString());
            out.put("fileCount", fileCount);
            out.put("arkFiles", arkFiles);
            out.put("hasPocketPdaFolder", hasPocketPdaFolder);
            return out.toString();
        } catch (Exception e) {
            return nfcErr("Failed inspecting USB-C OTG tree.");
        }
    }

    public static String writeFileToSavedTree(Context ctx, String filename, String mimeType, String content) {
        SharedPreferences prefs = ctx.getSharedPreferences(OTG_PREFS, Context.MODE_PRIVATE);
        String saved = prefs.getString(KEY_TREE_URI, null);
        if (saved == null || saved.isEmpty()) {
            return nfcErr("No USB-C OTG Ark folder mounted yet. Pick the USB drive folder first.");
        }
        try {
            Uri treeUri = Uri.parse(saved);
            ContentResolver cr = ctx.getContentResolver();
            String treeDocId = DocumentsContract.getTreeDocumentId(treeUri);
            Uri rootDocUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, treeDocId);
            Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, treeDocId);

            Uri targetDocUri = null;
            try (Cursor cursor = cr.query(
                    childrenUri,
                    new String[]{
                            DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                            DocumentsContract.Document.COLUMN_DISPLAY_NAME
                    },
                    null,
                    null,
                    null
            )) {
                if (cursor != null) {
                    while (cursor.moveToNext()) {
                        String docId = cursor.getString(0);
                        String displayName = cursor.getString(1);
                        if (filename.equals(displayName)) {
                            targetDocUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, docId);
                            break;
                        }
                    }
                }
            } catch (Exception ignored) {}

            if (targetDocUri == null) {
                targetDocUri = DocumentsContract.createDocument(
                        cr,
                        rootDocUri,
                        (mimeType != null && !mimeType.isEmpty()) ? mimeType : "application/json",
                        filename
                );
            }

            if (targetDocUri == null) {
                return nfcErr("Could not create document in USB-C Ark folder.");
            }

            byte[] bytes = (content != null ? content : "").getBytes(StandardCharsets.UTF_8);
            try (OutputStream os = cr.openOutputStream(targetDocUri, "wt")) {
                if (os == null) {
                    return nfcErr("Unable to open USB-C OTG output stream.");
                }
                os.write(bytes);
                os.flush();
            }

            JSONObject out = new JSONObject();
            out.put("ok", true);
            out.put("filename", filename);
            out.put("bytesWritten", bytes.length);
            out.put("treeUri", saved);
            return out.toString();
        } catch (Exception e) {
            return nfcErr("USB-C OTG write error: " + e.getMessage());
        }
    }
}
