package com.olira45.pocketlibrary;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Insets;
import android.location.Address;
import android.location.Geocoder;
import android.location.Location;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.common.model.RemoteModelManager;
import com.google.mlkit.vision.digitalink.DigitalInkRecognition;
import com.google.mlkit.vision.digitalink.DigitalInkRecognitionModel;
import com.google.mlkit.vision.digitalink.DigitalInkRecognitionModelIdentifier;
import com.google.mlkit.vision.digitalink.DigitalInkRecognizer;
import com.google.mlkit.vision.digitalink.DigitalInkRecognizerOptions;
import com.google.mlkit.vision.digitalink.Ink;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

public class MainActivity extends Activity {
    private static final String APP_ORIGIN = "https://pocket-library.local";
    private static final int REQ_FILE_CHOOSER = 1001;
    private static final int REQ_EXPORT_FILE = 1002;
    private static final int REQ_NOTIF_PERM = 1003;
    private static final int REQ_CONTACTS_PERM = 1004;
    private static final int REQ_CAMERA_PERM = 1005;
    private static final int REQ_LOCATION_PERM = 1006;
    private static final int REQ_PHOTO_PICK = 1007;
    private static final int REQ_CAMERA_CAPTURE = 1008;

    private FrameLayout rootContainer;
    private WebView webView;
    private ValueCallback<Uri[]> pendingFileCallback;
    private String pendingExportContent;

    private String pendingNotifReqId;
    private String pendingContactsReqId;
    private String pendingPhotoReqId;
    private String pendingLocationReqId;
    private String pendingLocationMode = "coarse";

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        rootContainer = new FrameLayout(this);
        webView = new WebView(this);
        rootContainer.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));
        setContentView(rootContainer);
        applySystemBarAppearance(false);

        rootContainer.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Insets bars = insets.getInsets(
                        WindowInsets.Type.systemBars()
                                | WindowInsets.Type.displayCutout()
                                | WindowInsets.Type.ime()
                );
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            } else {
                @SuppressWarnings("deprecation")
                int left = insets.getSystemWindowInsetLeft();
                @SuppressWarnings("deprecation")
                int top = insets.getSystemWindowInsetTop();
                @SuppressWarnings("deprecation")
                int right = insets.getSystemWindowInsetRight();
                @SuppressWarnings("deprecation")
                int bottom = insets.getSystemWindowInsetBottom();
                view.setPadding(left, top, right, bottom);
                return insets.consumeSystemWindowInsets();
            }
        });
        rootContainer.requestApplyInsets();

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportZoom(false);

        webView.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!"https".equals(url.getScheme()) || !"pocket-library.local".equals(url.getHost())) {
                    return super.shouldInterceptRequest(view, request);
                }

                String path = url.getPath();
                if (path == null || path.isEmpty() || "/".equals(path)) {
                    path = "index.html";
                } else {
                    path = path.startsWith("/") ? path.substring(1) : path;
                }

                if (!path.contains(".")) {
                    path = "index.html";
                }

                String assetPath = "www/" + path;
                try {
                    InputStream stream = getAssets().open(assetPath);
                    return new WebResourceResponse(guessMime(path), "UTF-8", stream);
                } catch (IOException e) {
                    try {
                        InputStream fallback = getAssets().open("www/index.html");
                        return new WebResourceResponse("text/html", "UTF-8", fallback);
                    } catch (IOException ignored) {
                        return null;
                    }
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme() == null ? "" : uri.getScheme();
                String host = uri.getHost() == null ? "" : uri.getHost();
                if ("https".equals(scheme) && "pocket-library.local".equals(host)) {
                    return false;
                }
                try {
                    Intent external = new Intent(Intent.ACTION_VIEW, uri);
                    startActivity(external);
                } catch (ActivityNotFoundException ignored) {}
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                if (pendingFileCallback != null) {
                    pendingFileCallback.onReceiveValue(null);
                }
                pendingFileCallback = filePathCallback;

                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);

                boolean allowMultiple = fileChooserParams != null
                        && fileChooserParams.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, allowMultiple);

                String mime = "*/*";
                if (fileChooserParams != null && fileChooserParams.getAcceptTypes() != null) {
                    for (String t : fileChooserParams.getAcceptTypes()) {
                        if (t != null && t.contains("pdf")) {
                            mime = "application/pdf";
                            break;
                        }
                    }
                }
                intent.setType(mime);

                try {
                    startActivityForResult(Intent.createChooser(intent, "Choose file"), REQ_FILE_CHOOSER);
                    return true;
                } catch (ActivityNotFoundException e) {
                    pendingFileCallback = null;
                    return false;
                }
            }
        });

        String startRoute = getIntent() != null ? getIntent().getStringExtra("open_route") : null;
        if (startRoute != null && startRoute.startsWith("/")) {
            webView.loadUrl(APP_ORIGIN + startRoute);
        } else {
            webView.loadUrl(APP_ORIGIN + "/");
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String route = intent.getStringExtra("open_route");
        if (route != null && route.startsWith("/") && webView != null) {
            webView.loadUrl(APP_ORIGIN + route);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_NOTIF_PERM) {
            String reqId = pendingNotifReqId;
            pendingNotifReqId = null;
            if (reqId != null) {
                boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
                resolveJs(reqId, jsonBool(granted, granted ? null : "Notification permission was denied."));
            }
        } else if (requestCode == REQ_CONTACTS_PERM) {
            String reqId = pendingContactsReqId;
            pendingContactsReqId = null;
            if (reqId != null) {
                boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
                if (granted) {
                    readDeviceContacts(reqId);
                } else {
                    resolveJs(reqId, jsonDenied("Contacts permission was denied. You can still add contacts manually or enable Contacts permission in Pixel settings."));
                }
            }
        } else if (requestCode == REQ_CAMERA_PERM) {
            String reqId = pendingPhotoReqId;
            if (reqId != null) {
                boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
                if (granted) {
                    launchCameraCapture();
                } else {
                    pendingPhotoReqId = null;
                    resolveJs(reqId, jsonDenied("Camera permission was denied. You can attach an existing image from Gallery instead."));
                }
            }
        } else if (requestCode == REQ_LOCATION_PERM) {
            String reqId = pendingLocationReqId;
            pendingLocationReqId = null;
            if (reqId != null) {
                boolean hasFine = checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                boolean hasCoarse = checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                if (!hasFine && !hasCoarse) {
                    resolveJs(reqId, jsonDenied("Location permission was denied. You can enter a location label manually."));
                } else {
                    fetchLocationNow(reqId, hasFine && "precise".equals(pendingLocationMode));
                }
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE_CHOOSER) {
            if (pendingFileCallback == null) return;
            Uri[] result = null;
            if (resultCode == RESULT_OK && data != null) {
                List<Uri> uris = new ArrayList<>();
                ClipData clip = data.getClipData();
                if (clip != null) {
                    for (int i = 0; i < clip.getItemCount(); i++) {
                        Uri u = clip.getItemAt(i).getUri();
                        if (u != null) uris.add(u);
                    }
                } else if (data.getData() != null) {
                    uris.add(data.getData());
                }
                if (!uris.isEmpty()) {
                    result = uris.toArray(new Uri[0]);
                }
            }
            pendingFileCallback.onReceiveValue(result);
            pendingFileCallback = null;
        } else if (requestCode == REQ_EXPORT_FILE) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingExportContent != null) {
                try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                    if (out != null) {
                        out.write(pendingExportContent.getBytes(StandardCharsets.UTF_8));
                        Toast.makeText(this, "File saved", Toast.LENGTH_SHORT).show();
                    }
                } catch (IOException e) {
                    Toast.makeText(this, "Could not save file", Toast.LENGTH_SHORT).show();
                }
            }
            pendingExportContent = null;
        } else if (requestCode == REQ_PHOTO_PICK) {
            String reqId = pendingPhotoReqId;
            pendingPhotoReqId = null;
            if (reqId == null) return;
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                Uri uri = data.getData();
                new Thread(() -> {
                    try (InputStream is = getContentResolver().openInputStream(uri)) {
                        Bitmap bmp = BitmapFactory.decodeStream(is);
                        if (bmp == null) {
                            resolveJs(reqId, jsonError("Could not read selected image."));
                            return;
                        }
                        String dataUrl = bitmapToDataUrl(bmp, 960);
                        JSONObject obj = new JSONObject();
                        obj.put("ok", true);
                        obj.put("dataUrl", dataUrl);
                        resolveJs(reqId, obj.toString());
                    } catch (Exception e) {
                        resolveJs(reqId, jsonError("Failed to attach photo."));
                    }
                }).start();
            } else {
                resolveJs(reqId, jsonError("No photo selected."));
            }
        } else if (requestCode == REQ_CAMERA_CAPTURE) {
            String reqId = pendingPhotoReqId;
            pendingPhotoReqId = null;
            if (reqId == null) return;
            if (resultCode == RESULT_OK && data != null && data.getExtras() != null) {
                Object raw = data.getExtras().get("data");
                if (raw instanceof Bitmap) {
                    try {
                        String dataUrl = bitmapToDataUrl((Bitmap) raw, 960);
                        JSONObject obj = new JSONObject();
                        obj.put("ok", true);
                        obj.put("dataUrl", dataUrl);
                        resolveJs(reqId, obj.toString());
                        return;
                    } catch (Exception ignored) {}
                }
            }
            resolveJs(reqId, jsonError("Photo capture cancelled."));
        }
    }

    private void launchCameraCapture() {
        Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        try {
            startActivityForResult(cam, REQ_CAMERA_CAPTURE);
        } catch (ActivityNotFoundException e) {
            String reqId = pendingPhotoReqId;
            pendingPhotoReqId = null;
            if (reqId != null) resolveJs(reqId, jsonError("No camera app available."));
        }
    }

    private static String bitmapToDataUrl(Bitmap src, int maxDim) {
        int w = src.getWidth();
        int h = src.getHeight();
        Bitmap scaled = src;
        if (w > maxDim || h > maxDim) {
            float ratio = Math.min((float) maxDim / w, (float) maxDim / h);
            scaled = Bitmap.createScaledBitmap(src, Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio)), true);
        }
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        scaled.compress(Bitmap.CompressFormat.JPEG, 78, baos);
        return "data:image/jpeg;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
    }

    private void readDeviceContacts(String reqId) {
        new Thread(() -> {
            try {
                Map<String, JSONObject> map = new LinkedHashMap<>();
                try (Cursor c = getContentResolver().query(
                        ContactsContract.Contacts.CONTENT_URI,
                        new String[]{ContactsContract.Contacts._ID, ContactsContract.Contacts.DISPLAY_NAME_PRIMARY},
                        null, null,
                        ContactsContract.Contacts.DISPLAY_NAME_PRIMARY + " ASC"
                )) {
                    if (c != null) {
                        int idIdx = c.getColumnIndex(ContactsContract.Contacts._ID);
                        int nameIdx = c.getColumnIndex(ContactsContract.Contacts.DISPLAY_NAME_PRIMARY);
                        while (c.moveToNext() && map.size() < 80) {
                            String cid = c.getString(idIdx);
                            String name = c.getString(nameIdx);
                            if (name == null || name.trim().isEmpty()) continue;
                            JSONObject item = new JSONObject();
                            item.put("name", name.trim());
                            item.put("phone", "");
                            item.put("email", "");
                            map.put(cid, item);
                        }
                    }
                }

                try (Cursor p = getContentResolver().query(
                        ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                        new String[]{ContactsContract.CommonDataKinds.Phone.CONTACT_ID, ContactsContract.CommonDataKinds.Phone.NUMBER},
                        null, null, null
                )) {
                    if (p != null) {
                        int cidIdx = p.getColumnIndex(ContactsContract.CommonDataKinds.Phone.CONTACT_ID);
                        int numIdx = p.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER);
                        while (p.moveToNext()) {
                            JSONObject item = map.get(p.getString(cidIdx));
                            if (item != null && item.optString("phone").isEmpty()) {
                                String num = p.getString(numIdx);
                                if (num != null) item.put("phone", num.trim());
                            }
                        }
                    }
                }

                try (Cursor em = getContentResolver().query(
                        ContactsContract.CommonDataKinds.Email.CONTENT_URI,
                        new String[]{ContactsContract.CommonDataKinds.Email.CONTACT_ID, ContactsContract.CommonDataKinds.Email.ADDRESS},
                        null, null, null
                )) {
                    if (em != null) {
                        int cidIdx = em.getColumnIndex(ContactsContract.CommonDataKinds.Email.CONTACT_ID);
                        int addrIdx = em.getColumnIndex(ContactsContract.CommonDataKinds.Email.ADDRESS);
                        while (em.moveToNext()) {
                            JSONObject item = map.get(em.getString(cidIdx));
                            if (item != null && item.optString("email").isEmpty()) {
                                String addr = em.getString(addrIdx);
                                if (addr != null) item.put("email", addr.trim());
                            }
                        }
                    }
                }

                JSONArray arr = new JSONArray(map.values());
                JSONObject res = new JSONObject();
                res.put("ok", true);
                res.put("contacts", arr);
                resolveJs(reqId, res.toString());
            } catch (Exception e) {
                resolveJs(reqId, jsonError("Could not read contacts from device."));
            }
        }).start();
    }

    @SuppressLint("MissingPermission")
    private void fetchLocationNow(String reqId, boolean usePrecise) {
        new Thread(() -> {
            try {
                LocationManager lm = (LocationManager) getSystemService(LOCATION_SERVICE);
                if (lm == null) {
                    resolveJs(reqId, jsonError("Location service unavailable."));
                    return;
                }
                Location best = null;
                List<String> providers = new ArrayList<>();
                if (usePrecise) providers.add(LocationManager.GPS_PROVIDER);
                providers.add(LocationManager.NETWORK_PROVIDER);
                providers.add(LocationManager.PASSIVE_PROVIDER);

                for (String prov : providers) {
                    try {
                        if (!lm.isProviderEnabled(prov)) continue;
                        Location loc = lm.getLastKnownLocation(prov);
                        if (loc != null && (best == null || loc.getTime() > best.getTime())) {
                            best = loc;
                        }
                    } catch (SecurityException ignored) {}
                }

                if (best == null) {
                    resolveJs(reqId, jsonError("No recent location fix available yet. Make sure Pixel Location is turned on."));
                    return;
                }

                double lat = best.getLatitude();
                double lng = best.getLongitude();
                String label = String.format(Locale.US, "%.4f, %.4f", lat, lng);
                try {
                    Geocoder geocoder = new Geocoder(this, Locale.getDefault());
                    @SuppressWarnings("deprecation")
                    List<Address> addrs = geocoder.getFromLocation(lat, lng, 1);
                    if (addrs != null && !addrs.isEmpty()) {
                        Address a = addrs.get(0);
                        String locality = a.getLocality() != null ? a.getLocality() : a.getSubAdminArea();
                        String area = a.getAdminArea();
                        if (usePrecise && a.getThoroughfare() != null) {
                            label = a.getThoroughfare() + (locality != null ? ", " + locality : "");
                        } else if (locality != null) {
                            label = locality + (area != null ? ", " + area : "");
                        }
                    }
                } catch (Exception ignored) {}

                JSONObject res = new JSONObject();
                res.put("ok", true);
                res.put("lat", lat);
                res.put("lng", lng);
                res.put("accuracy", usePrecise ? "precise" : "coarse");
                res.put("label", label);
                resolveJs(reqId, res.toString());
            } catch (Exception e) {
                resolveJs(reqId, jsonError("Could not read location."));
            }
        }).start();
    }

    private void runInkRecognition(String reqId, String strokesJson) {
        try {
            Ink.Builder inkBuilder = Ink.builder();
            JSONArray arr = new JSONArray(strokesJson);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject strokeObj = arr.getJSONObject(i);
                JSONArray pts = strokeObj.getJSONArray("points");
                Ink.Stroke.Builder sb = Ink.Stroke.builder();
                for (int j = 0; j < pts.length(); j++) {
                    JSONObject pt = pts.getJSONObject(j);
                    sb.addPoint(Ink.Point.create(
                            (float) pt.getDouble("x"),
                            (float) pt.getDouble("y"),
                            pt.optLong("t", System.currentTimeMillis())
                    ));
                }
                inkBuilder.addStroke(sb.build());
            }
            Ink ink = inkBuilder.build();
            DigitalInkRecognitionModelIdentifier modelId = DigitalInkRecognitionModelIdentifier.EN_US;
            DigitalInkRecognitionModel model = DigitalInkRecognitionModel.builder(modelId).build();
            RemoteModelManager manager = RemoteModelManager.getInstance();
            manager.isModelDownloaded(model)
                    .addOnSuccessListener(downloaded -> {
                        if (downloaded) {
                            recognizeWithModel(reqId, model, ink);
                        } else {
                            manager.download(model, new DownloadConditions.Builder().build())
                                    .addOnSuccessListener(unused -> recognizeWithModel(reqId, model, ink))
                                    .addOnFailureListener(e -> resolveJs(
                                            reqId,
                                            jsonError("English handwriting model needs a one-time download while online. Your handwritten strokes are preserved.")
                                    ));
                        }
                    })
                    .addOnFailureListener(e -> resolveJs(reqId, jsonError("Handwriting recognition unavailable on this device.")));
        } catch (Exception e) {
            resolveJs(reqId, jsonError("Could not prepare ink strokes for recognition."));
        }
    }

    private void recognizeWithModel(String reqId, DigitalInkRecognitionModel model, Ink ink) {
        DigitalInkRecognizer recognizer = DigitalInkRecognition.getClient(
                DigitalInkRecognizerOptions.builder(model).build()
        );
        recognizer.recognize(ink)
                .addOnSuccessListener(result -> {
                    String text = result.getCandidates().isEmpty() ? "" : result.getCandidates().get(0).getText();
                    try {
                        JSONObject res = new JSONObject();
                        res.put("ok", true);
                        res.put("text", text != null ? text : "");
                        resolveJs(reqId, res.toString());
                    } catch (JSONException ignored) {}
                    recognizer.close();
                })
                .addOnFailureListener(e -> {
                    resolveJs(reqId, jsonError("Could not recognize handwriting—your original ink is kept."));
                    recognizer.close();
                });
    }

    private void resolveJs(String reqId, String jsonPayload) {
        runOnUiThread(() -> {
            if (webView == null) return;
            String escapedReq = JSONObject.quote(reqId);
            String escapedJson = JSONObject.quote(jsonPayload);
            webView.evaluateJavascript("window.__pocketAndroidResolve?.(" + escapedReq + "," + escapedJson + ")", null);
        });
    }

    private static String jsonError(String msg) {
        try {
            return new JSONObject().put("ok", false).put("error", msg).toString();
        } catch (JSONException e) {
            return "{\"ok\":false}";
        }
    }

    private static String jsonDenied(String msg) {
        try {
            return new JSONObject().put("ok", false).put("denied", true).put("error", msg).toString();
        } catch (JSONException e) {
            return "{\"ok\":false,\"denied\":true}";
        }
    }

    private static String jsonBool(boolean ok, String err) {
        try {
            JSONObject obj = new JSONObject().put("ok", ok);
            if (err != null) obj.put("error", err);
            return obj.toString();
        } catch (JSONException e) {
            return "{\"ok\":false}";
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    private static String guessMime(String path) {
        String lower = path.toLowerCase();
        if (lower.endsWith(".html")) return "text/html";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript";
        if (lower.endsWith(".css")) return "text/css";
        if (lower.endsWith(".json")) return "application/json";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".wasm")) return "application/wasm";
        return "application/octet-stream";
    }

    @SuppressWarnings("deprecation")
    private void applySystemBarAppearance(boolean isDark) {
        int bgColor = isDark ? Color.parseColor("#15201b") : Color.parseColor("#f6f4ec");
        if (rootContainer != null) {
            rootContainer.setBackgroundColor(bgColor);
        }
        Window window = getWindow();
        if (window == null) return;
        window.setStatusBarColor(bgColor);
        window.setNavigationBarColor(bgColor);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                        | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controller.setSystemBarsAppearance(isDark ? 0 : mask, mask);
            }
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            View decor = window.getDecorView();
            int flags = decor.getSystemUiVisibility();
            if (isDark) {
                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            } else {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            }
            decor.setSystemUiVisibility(flags);
        }
    }

    private class AndroidBridge {
        @JavascriptInterface
        public boolean isAndroidApp() {
            return true;
        }

        @JavascriptInterface
        public void setTheme(boolean isDark) {
            runOnUiThread(() -> applySystemBarAppearance(isDark));
        }

        @JavascriptInterface
        public void scheduleReminder(String id, String title, String body, long triggerAtMs, String repeat) {
            ReminderReceiver.scheduleAlarm(getApplicationContext(), id, title, body, triggerAtMs, repeat);
        }

        @JavascriptInterface
        public void cancelReminder(String id) {
            ReminderReceiver.cancelAlarm(getApplicationContext(), id);
        }

        @JavascriptInterface
        public void saveExportFile(String filename, String mimeType, String content) {
            runOnUiThread(() -> {
                pendingExportContent = content;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType(mimeType != null && !mimeType.isEmpty() ? mimeType : "application/octet-stream");
                intent.putExtra(Intent.EXTRA_TITLE, filename != null ? filename : "export.txt");
                try {
                    startActivityForResult(intent, REQ_EXPORT_FILE);
                } catch (ActivityNotFoundException e) {
                    pendingExportContent = null;
                    Toast.makeText(MainActivity.this, "No file picker available", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void recognizeInk(String reqId, String strokesJson) {
            runInkRecognition(reqId, strokesJson);
        }

        @JavascriptInterface
        public void requestNotificationPermission(String reqId) {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) {
                    resolveJs(reqId, jsonBool(true, null));
                    return;
                }
                pendingNotifReqId = reqId;
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF_PERM);
            });
        }

        @JavascriptInterface
        public void requestContactsImport(String reqId) {
            runOnUiThread(() -> {
                if (checkSelfPermission(Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED) {
                    readDeviceContacts(reqId);
                    return;
                }
                pendingContactsReqId = reqId;
                requestPermissions(new String[]{Manifest.permission.READ_CONTACTS}, REQ_CONTACTS_PERM);
            });
        }

        @JavascriptInterface
        public void pickOrCapturePhoto(String reqId, String source) {
            runOnUiThread(() -> {
                pendingPhotoReqId = reqId;
                if ("camera".equals(source)) {
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        launchCameraCapture();
                    } else {
                        requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAMERA_PERM);
                    }
                } else {
                    Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    pick.addCategory(Intent.CATEGORY_OPENABLE);
                    pick.setType("image/*");
                    try {
                        startActivityForResult(pick, REQ_PHOTO_PICK);
                    } catch (ActivityNotFoundException e) {
                        pendingPhotoReqId = null;
                        resolveJs(reqId, jsonError("No photo picker available."));
                    }
                }
            });
        }

        @JavascriptInterface
        public void requestCurrentLocation(String reqId, String mode) {
            runOnUiThread(() -> {
                boolean wantPrecise = "precise".equals(mode);
                pendingLocationMode = wantPrecise ? "precise" : "coarse";
                boolean hasFine = checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                boolean hasCoarse = checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;

                if ((wantPrecise && hasFine) || (!wantPrecise && (hasCoarse || hasFine))) {
                    fetchLocationNow(reqId, wantPrecise && hasFine);
                    return;
                }
                pendingLocationReqId = reqId;
                if (wantPrecise) {
                    requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION}, REQ_LOCATION_PERM);
                } else {
                    requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_LOCATION_PERM);
                }
            });
        }
    }
}
