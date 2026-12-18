package com.olira45.pocketlibrary;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.UiModeManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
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
import android.provider.CalendarContract;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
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
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.digitalink.Ink;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import android.content.SharedPreferences;
import java.io.BufferedInputStream;
import java.io.ByteArrayInputStream;
import java.io.FileInputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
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
    private static final String DEFAULT_OTA_ORIGIN = "https://pocket-library.o-lira45.workers.dev";
    private static final String OTA_PREFS = "pocket_pda_ota_v1";
    private final AtomicBoolean otaSyncRunning = new AtomicBoolean(false);
    private static final int REQ_FILE_CHOOSER = 1001;
    private static final int REQ_EXPORT_FILE = 1002;
    private static final int REQ_NOTIF_PERM = 1003;
    private static final int REQ_CONTACTS_PERM = 1004;
    private static final int REQ_CAMERA_PERM = 1005;
    private static final int REQ_LOCATION_PERM = 1006;
    private static final int REQ_PHOTO_PICK = 1007;
    private static final int REQ_CAMERA_CAPTURE = 1008;
    private static final int REQ_CALENDAR_PERM = 1009;
    private static final int REQ_AUDIO_PERM = 1010;
    private static final int REQ_WEB_MEDIA_PERM = 1011;
    private static final int REQ_WEB_GEO_PERM = 1012;
    private static final int REQ_STARTUP_PERMS = 1013;
    private static final int REQ_USB_OTG_TREE = 1014;

    private FrameLayout rootContainer;
    private WebView webView;
    private ValueCallback<Uri[]> pendingFileCallback;
    private String pendingExportContent;
    private boolean pendingExportBinary = false;

    private String pendingNotifReqId;
    private String pendingContactsReqId;
    private String pendingCalendarReqId;
    private String pendingPhotoReqId;
    private String pendingLocationReqId;
    private String pendingLocationMode = "coarse";
    private String pendingVoiceReqId;
    private String pendingVoiceLang = "en-US";
    private String pendingIncomingFileJson;
    private String pendingUsbTreeReqId;
    private PermissionRequest pendingWebMediaRequest;
    private String pendingWebGeoOrigin;
    private GeolocationPermissions.Callback pendingWebGeoCallback;
    private Object backInvokedCallback;

    private PixelSensorHub pixelSensorHub;
    private NfcAndUsbHub nfcAndUsbHub;
    private volatile boolean sensorsRequestedActive = false;

    private TextToSpeech tts;
    private boolean ttsReady = false;
    private SpeechRecognizer speechRecognizer;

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
        webView.setFocusable(true);
        webView.setFocusableInTouchMode(true);
        if (isTelevisionDevice()) {
            settings.setNeedInitialFocus(true);
            webView.requestFocus();
        }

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

                if (!isSafeRelativePath(path)) {
                    return null;
                }

                Map<String, String> noCacheHeaders = new HashMap<>();
                noCacheHeaders.put("Cache-Control", "no-store, no-cache, must-revalidate");
                noCacheHeaders.put("Pragma", "no-cache");

                // 1. Prefer live OTA bundle in getFilesDir()/live_www/
                File liveFile = resolveSafeLiveFile(path);
                if (liveFile != null) {
                    try {
                        return new WebResourceResponse(guessMime(path), "UTF-8", 200, "OK", noCacheHeaders, new FileInputStream(liveFile));
                    } catch (IOException ignored) {}
                }

                // 2. Fallback to baked-in APK assets/www/ then assets/public/ (also serves unchanged packs/ and books/)
                try {
                    InputStream stream = openApkWebAsset(path);
                    return new WebResourceResponse(guessMime(path), "UTF-8", 200, "OK", noCacheHeaders, stream);
                } catch (IOException e) {
                    // Never return SPA index.html for missing binary, data, pack, or script assets
                    if (isNonHtmlAssetPath(path)) {
                        return new WebResourceResponse(
                                "text/plain",
                                "UTF-8",
                                404,
                                "Not Found",
                                noCacheHeaders,
                                new ByteArrayInputStream(new byte[0])
                        );
                    }
                    // 3. SPA route fallback (prefer live_www/index.html if active)
                    File liveIndex = resolveSafeLiveFile("index.html");
                    if (liveIndex != null) {
                        try {
                            return new WebResourceResponse("text/html", "UTF-8", 200, "OK", noCacheHeaders, new FileInputStream(liveIndex));
                        } catch (IOException ignored) {}
                    }
                    try {
                        InputStream fallback = openApkWebAsset("index.html");
                        return new WebResourceResponse("text/html", "UTF-8", 200, "OK", noCacheHeaders, fallback);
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
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    if (request == null) return;
                    boolean wantsAudio = false;
                    boolean wantsVideo = false;
                    String[] resources = request.getResources();
                    if (resources != null) {
                        for (String r : resources) {
                            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) {
                                wantsAudio = true;
                            } else if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) {
                                wantsVideo = true;
                            }
                        }
                    }
                    if (!wantsAudio && !wantsVideo) {
                        request.deny();
                        return;
                    }
                    List<String> missingPerms = new ArrayList<>();
                    if (wantsAudio && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                        missingPerms.add(Manifest.permission.RECORD_AUDIO);
                    }
                    if (wantsVideo && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                        missingPerms.add(Manifest.permission.CAMERA);
                    }
                    if (missingPerms.isEmpty()) {
                        List<String> grantedResources = new ArrayList<>();
                        if (wantsAudio) grantedResources.add(PermissionRequest.RESOURCE_AUDIO_CAPTURE);
                        if (wantsVideo) grantedResources.add(PermissionRequest.RESOURCE_VIDEO_CAPTURE);
                        request.grant(grantedResources.toArray(new String[0]));
                    } else {
                        if (pendingWebMediaRequest != null) {
                            try { pendingWebMediaRequest.deny(); } catch (Exception ignored) {}
                        }
                        pendingWebMediaRequest = request;
                        requestPermissions(missingPerms.toArray(new String[0]), REQ_WEB_MEDIA_PERM);
                    }
                });
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest r){runOnUiThread(() -> { if (pendingWebMediaRequest == r) pendingWebMediaRequest = null; });}

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                runOnUiThread(() -> {
                    if (callback == null) return;
                    boolean hasFine = checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                    boolean hasCoarse = checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                    if (hasFine || hasCoarse) {
                        callback.invoke(origin, true, false);
                    } else {
                        if (pendingWebGeoCallback != null) {
                            try { pendingWebGeoCallback.invoke(pendingWebGeoOrigin, false, false); } catch (Exception ignored) {}
                        }
                        pendingWebGeoOrigin = origin;
                        pendingWebGeoCallback = callback;
                        requestPermissions(
                                new String[]{Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION},
                                REQ_WEB_GEO_PERM
                        );
                    }
                });
            }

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

        reconcileLiveBundleOnStartup();
        pixelSensorHub = new PixelSensorHub(this);
        nfcAndUsbHub = new NfcAndUsbHub();

        String startRoute = resolveRouteFromIntent(getIntent());
        String openedRemId = getIntent() != null ? getIntent().getStringExtra("reminder_id") : null;
        if (openedRemId != null && !openedRemId.isEmpty()) {
            ReminderReceiver.dismissNotification(getApplicationContext(), openedRemId, -1L);
        }
        if (startRoute != null && startRoute.startsWith("/")) {
            webView.loadUrl(APP_ORIGIN + startRoute);
        } else {
            webView.loadUrl(APP_ORIGIN + "/");
        }

        initTextToSpeech();
        extractIncomingIntent(getIntent());
        ReminderReceiver.ensureNotificationChannel(getApplicationContext());
        ReminderReceiver.refreshLockScreenUtilityBarIfEnabled(getApplicationContext());
        requestRuntimeMicAndNotificationPermissionsOnce();
        registerModernBackHandler();
    }

    private void requestRuntimeMicAndNotificationPermissionsOnce() {
        try {
            android.content.SharedPreferences prefs = getSharedPreferences("pocket_pda_perms_v1", MODE_PRIVATE);
            if (prefs.getBoolean("startup_perms_prompted_v1", false)) return;
            List<String> needed = new ArrayList<>();
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.RECORD_AUDIO);
            }
            if (Build.VERSION.SDK_INT >= 33
                    && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.POST_NOTIFICATIONS);
            }
            prefs.edit().putBoolean("startup_perms_prompted_v1", true).apply();
            if (!needed.isEmpty()) {
                requestPermissions(needed.toArray(new String[0]), REQ_STARTUP_PERMS);
            }
        } catch (Exception ignored) {}
    }

    private void registerModernBackHandler() {
        if (Build.VERSION.SDK_INT >= 33) {
            try {
                android.window.OnBackInvokedCallback cb = () -> {
                    if (webView != null && webView.canGoBack()) {
                        webView.goBack();
                    } else {
                        finish();
                    }
                };
                backInvokedCallback = cb;
                getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                        android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                        cb
                );
            } catch (Exception ignored) {}
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
        }
        if (nfcAndUsbHub != null) {
            nfcAndUsbHub.enableForegroundDispatch(this);
        }
        if (sensorsRequestedActive && pixelSensorHub != null) {
            pixelSensorHub.start(this::dispatchNativeSensorFrame);
        }
    }

    @Override
    protected void onPause() {
        if (nfcAndUsbHub != null) {
            nfcAndUsbHub.disableForegroundDispatch(this);
        }
        if (pixelSensorHub != null) {
            pixelSensorHub.stop();
        }
        if (webView != null) {
            webView.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (nfcAndUsbHub != null && nfcAndUsbHub.handleNfcIntent(intent, new NfcAndUsbHub.NfcEventCallback() {
            @Override
            public void onTagWritten(String reqId, String jsonResult) {
                resolveJs(reqId, jsonResult);
            }

            @Override
            public void onTagRead(String jsonResult) {
                dispatchNativeNfcTransform(jsonResult);
            }
        })) {
            return;
        }
        String route = resolveRouteFromIntent(intent);
        String openedRemId = intent.getStringExtra("reminder_id");
        if (openedRemId != null && !openedRemId.isEmpty()) {
            ReminderReceiver.dismissNotification(getApplicationContext(), openedRemId, -1L);
        }
        if (route != null && route.startsWith("/") && webView != null) {
            webView.loadUrl(APP_ORIGIN + route);
        }
        extractIncomingIntent(intent);
    }

    @Override
    protected void onDestroy() {
        sensorsRequestedActive = false;
        if (pixelSensorHub != null) {
            pixelSensorHub.stop();
        }
        if (Build.VERSION.SDK_INT >= 33 && backInvokedCallback instanceof android.window.OnBackInvokedCallback) {
            try {
                getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback((android.window.OnBackInvokedCallback) backInvokedCallback);
            } catch (Exception ignored) {}
            backInvokedCallback = null;
        }
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {}
            tts = null;
        }
        if (speechRecognizer != null) {
            try {
                speechRecognizer.destroy();
            } catch (Exception ignored) {}
            speechRecognizer = null;
        }
        super.onDestroy();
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
        } else if (requestCode == REQ_CALENDAR_PERM) {
            String reqId = pendingCalendarReqId;
            pendingCalendarReqId = null;
            if (reqId != null) {
                boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
                if (granted) {
                    readDeviceCalendar(reqId);
                } else {
                    resolveJs(reqId, jsonDenied("Calendar permission was denied. You can still import .ics calendar files."));
                }
            }
        } else if (requestCode == REQ_AUDIO_PERM) {
            String reqId = pendingVoiceReqId;
            pendingVoiceReqId = null;
            if (reqId != null) {
                boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
                if (granted) {
                    startVoiceRecognitionNow(reqId, pendingVoiceLang);
                } else {
                    resolveJs(reqId, jsonDenied("Microphone permission was denied. You can type commands to Wednesday anytime."));
                }
            }
        } else if (requestCode == REQ_WEB_MEDIA_PERM) {
            PermissionRequest req = pendingWebMediaRequest;
            pendingWebMediaRequest = null;
            if (req != null) {
                String[] requested = req.getResources();
                List<String> grantedResources = new ArrayList<>();
                if (requested != null) {
                    for (String r : requested) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)
                                && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                            grantedResources.add(PermissionRequest.RESOURCE_AUDIO_CAPTURE);
                        } else if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)
                                && checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                            grantedResources.add(PermissionRequest.RESOURCE_VIDEO_CAPTURE);
                        }
                    }
                }
                if (!grantedResources.isEmpty()) {
                    req.grant(grantedResources.toArray(new String[0]));
                } else {
                    req.deny();
                }
            }
        } else if (requestCode == REQ_WEB_GEO_PERM) {
            GeolocationPermissions.Callback cb = pendingWebGeoCallback;
            String origin = pendingWebGeoOrigin;
            pendingWebGeoCallback = null;
            pendingWebGeoOrigin = null;
            if (cb != null) {
                boolean hasFine = checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                boolean hasCoarse = checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                cb.invoke(origin, hasFine || hasCoarse, false);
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
                        byte[] bytes = pendingExportBinary
                                ? Base64.decode(pendingExportContent, Base64.DEFAULT)
                                : pendingExportContent.getBytes(StandardCharsets.UTF_8);
                        out.write(bytes);
                        Toast.makeText(this, "File saved", Toast.LENGTH_SHORT).show();
                    }
                } catch (IOException e) {
                    Toast.makeText(this, "Could not save file", Toast.LENGTH_SHORT).show();
                }
            }
            pendingExportContent = null;
            pendingExportBinary = false;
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
        } else if (requestCode == REQ_USB_OTG_TREE) {
            String reqId = pendingUsbTreeReqId;
            pendingUsbTreeReqId = null;
            if (reqId == null) return;
            if (resultCode == RESULT_OK && data != null) {
                resolveJs(reqId, NfcAndUsbHub.handleTreePicked(MainActivity.this, data));
            } else {
                resolveJs(reqId, jsonError("USB-C OTG Ark folder selection cancelled."));
            }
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

    private void runPageOcr(String reqId, String base64Jpeg) {
        try {
            if (base64Jpeg == null || base64Jpeg.isEmpty()) {
                resolveJs(reqId, jsonError("No image data supplied for page OCR."));
                return;
            }
            String cleanBase64 = base64Jpeg;
            int commaIdx = cleanBase64.indexOf(',');
            if (commaIdx >= 0) {
                cleanBase64 = cleanBase64.substring(commaIdx + 1);
            }
            byte[] bytes = Base64.decode(cleanBase64, Base64.DEFAULT);
            Bitmap bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
            if (bmp == null) {
                resolveJs(reqId, jsonError("Could not decode rendered PDF page image."));
                return;
            }
            InputImage image = InputImage.fromBitmap(bmp, 0);
            TextRecognizer recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
            recognizer.process(image)
                    .addOnSuccessListener(visionText -> {
                        String text = visionText != null ? visionText.getText() : "";
                        try {
                            JSONObject res = new JSONObject();
                            res.put("ok", true);
                            res.put("text", text != null ? text.trim() : "");
                            resolveJs(reqId, res.toString());
                        } catch (JSONException ignored) {}
                        recognizer.close();
                    })
                    .addOnFailureListener(e -> {
                        resolveJs(reqId, jsonError("On-device OCR could not extract text from this page."));
                        recognizer.close();
                    });
        } catch (Exception e) {
            resolveJs(reqId, jsonError("Failed to prepare page image for OCR."));
        }
    }

    private void initTextToSpeech() {
        try {
            tts = new TextToSpeech(getApplicationContext(), status -> {
                ttsReady = (status == TextToSpeech.SUCCESS);
                if (ttsReady && tts != null) {
                    tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override
                        public void onStart(String utteranceId) {
                            emitTtsEvent(utteranceId, "start");
                        }

                        @Override
                        public void onDone(String utteranceId) {
                            emitTtsEvent(utteranceId, "done");
                        }

                        @Override
                        public void onError(String utteranceId) {
                            emitTtsEvent(utteranceId, "error");
                        }
                    });
                }
            });
        } catch (Exception ignored) {
            ttsReady = false;
        }
    }

    private void emitTtsEvent(String utteranceId, String status) {
        runOnUiThread(() -> {
            if (webView == null) return;
            String idEsc = JSONObject.quote(utteranceId != null ? utteranceId : "");
            String stEsc = JSONObject.quote(status);
            webView.evaluateJavascript("window.__pocketTtsEvent?.(" + idEsc + "," + stEsc + ")", null);
        });
    }

    private void releaseSpeechRecognizer() { if (speechRecognizer != null) { try { speechRecognizer.cancel(); } catch (Exception ignored) {} try { speechRecognizer.destroy(); } catch (Exception ignored) {} speechRecognizer = null; } }

    private void startVoiceRecognitionNow(String reqId, String bcp47Lang) {
        runOnUiThread(() -> {
            if (!SpeechRecognizer.isRecognitionAvailable(this)) {
                resolveJs(reqId, jsonError("Voice recognition service is unavailable on this device."));
                return;
            }
            try {
                if (speechRecognizer != null) {
                    speechRecognizer.destroy();
                }
                speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
                speechRecognizer.setRecognitionListener(new RecognitionListener() {
                    private boolean finished = false;
                    @Override public void onReadyForSpeech(Bundle params) {}
                    @Override public void onBeginningOfSpeech() {}
                    @Override public void onRmsChanged(float rmsdB) {}
                    @Override public void onBufferReceived(byte[] buffer) {}
                    @Override public void onEndOfSpeech() {}
                    @Override public void onPartialResults(Bundle partialResults) {}
                    @Override public void onEvent(int eventType, Bundle params) {}

                    @Override
                    public void onError(int error) {
                        if (finished) return;
                        finished = true;
                        releaseSpeechRecognizer();
                        String msg = error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT
                                ? "I did not catch speech. Tap again or type your request."
                                : "Voice recognition interrupted (code " + error + ").";
                        resolveJs(reqId, jsonError(msg));
                    }

                    @Override
                    public void onResults(Bundle results) {
                        if (finished) return;
                        finished = true;
                        ArrayList<String> matches = results != null
                                ? results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                                : null;
                        String transcript = (matches != null && !matches.isEmpty()) ? matches.get(0) : "";
                        if (transcript == null || transcript.trim().isEmpty()) {
                            resolveJs(reqId, jsonError("No speech recognized."));
                            return;
                        }
                        try {
                            JSONObject obj = new JSONObject();
                            obj.put("ok", true);
                            obj.put("transcript", transcript.trim());
                            resolveJs(reqId, obj.toString());
                        } catch (JSONException e) {
                            resolveJs(reqId, jsonError("Could not package transcript."));
                        } finally { releaseSpeechRecognizer(); }
                    }
                });
                Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, bcp47Lang != null && !bcp47Lang.isEmpty() ? bcp47Lang : "en-US");
                i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
                speechRecognizer.startListening(i);
            } catch (Exception e) {
                resolveJs(reqId, jsonError("Could not start voice recognition."));
            }
        });
    }

    private void readDeviceCalendar(String reqId) {
        new Thread(() -> {
            try {
                JSONArray events = new JSONArray();
                long now = System.currentTimeMillis();
                long startWindow = now - 7L * 24L * 60L * 60L * 1000L;
                long endWindow = now + 90L * 24L * 60L * 60L * 1000L;
                String[] proj = new String[]{
                        CalendarContract.Events.TITLE,
                        CalendarContract.Events.DTSTART,
                        CalendarContract.Events.DTEND,
                        CalendarContract.Events.EVENT_LOCATION,
                        CalendarContract.Events.DESCRIPTION
                };
                String sel = CalendarContract.Events.DTSTART + " >= ? AND " + CalendarContract.Events.DTSTART + " <= ?";
                String[] args = new String[]{String.valueOf(startWindow), String.valueOf(endWindow)};
                try (Cursor c = getContentResolver().query(
                        CalendarContract.Events.CONTENT_URI,
                        proj,
                        sel,
                        args,
                        CalendarContract.Events.DTSTART + " ASC"
                )) {
                    if (c != null) {
                        int tIdx = c.getColumnIndex(CalendarContract.Events.TITLE);
                        int sIdx = c.getColumnIndex(CalendarContract.Events.DTSTART);
                        int eIdx = c.getColumnIndex(CalendarContract.Events.DTEND);
                        int lIdx = c.getColumnIndex(CalendarContract.Events.EVENT_LOCATION);
                        int dIdx = c.getColumnIndex(CalendarContract.Events.DESCRIPTION);
                        while (c.moveToNext() && events.length() < 100) {
                            String title = tIdx >= 0 ? c.getString(tIdx) : null;
                            if (title == null || title.trim().isEmpty()) continue;
                            long dtStart = sIdx >= 0 ? c.getLong(sIdx) : 0L;
                            long dtEnd = eIdx >= 0 ? c.getLong(eIdx) : (dtStart + 3600000L);
                            JSONObject ev = new JSONObject();
                            ev.put("title", title.trim());
                            ev.put("dtstart", dtStart);
                            ev.put("dtend", dtEnd > dtStart ? dtEnd : dtStart + 3600000L);
                            ev.put("location", lIdx >= 0 && c.getString(lIdx) != null ? c.getString(lIdx).trim() : "");
                            ev.put("description", dIdx >= 0 && c.getString(dIdx) != null ? c.getString(dIdx).trim() : "");
                            events.put(ev);
                        }
                    }
                }
                JSONObject res = new JSONObject();
                res.put("ok", true);
                res.put("events", events);
                resolveJs(reqId, res.toString());
            } catch (Exception e) {
                resolveJs(reqId, jsonError("Could not read calendar events from device."));
            }
        }).start();
    }

    private void extractIncomingIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (!Intent.ACTION_VIEW.equals(action) && !Intent.ACTION_SEND.equals(action) && !Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            return;
        }
        new Thread(() -> {
            try {
                Uri targetUri = null;
                if (Intent.ACTION_VIEW.equals(action)) {
                    targetUri = intent.getData();
                } else if (Intent.ACTION_SEND.equals(action)) {
                    @SuppressWarnings("deprecation")
                    Uri stream = intent.getParcelableExtra(Intent.EXTRA_STREAM);
                    targetUri = stream;
                    if (targetUri == null) {
                        String sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
                        if (sharedText != null && !sharedText.trim().isEmpty()) {
                            JSONObject obj = new JSONObject();
                            obj.put("name", "shared-note.txt");
                            obj.put("mimeType", "text/plain");
                            obj.put("base64", Base64.encodeToString(sharedText.getBytes(StandardCharsets.UTF_8), Base64.NO_WRAP));
                            deliverIncomingPayload(obj.toString());
                            return;
                        }
                    }
                } else if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
                    @SuppressWarnings("deprecation")
                    ArrayList<Uri> streams = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                    if (streams != null && !streams.isEmpty()) targetUri = streams.get(0);
                }

                if (targetUri == null) return;
                String name = queryDisplayName(targetUri);
                String mime = getContentResolver().getType(targetUri);
                if (mime == null || mime.isEmpty()) mime = guessMime(name);

                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                try (InputStream is = getContentResolver().openInputStream(targetUri)) {
                    if (is == null) return;
                    byte[] buf = new byte[8192];
                    int read;
                    int total = 0;
                    int maxBytes = 24 * 1024 * 1024;
                    while ((read = is.read(buf)) != -1) {
                        total += read;
                        if (total > maxBytes) {
                            runOnUiThread(() -> Toast.makeText(this, "File exceeds 24 MB inline limit", Toast.LENGTH_SHORT).show());
                            return;
                        }
                        baos.write(buf, 0, read);
                    }
                }

                JSONObject obj = new JSONObject();
                obj.put("name", name);
                obj.put("mimeType", mime);
                obj.put("base64", Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP));
                deliverIncomingPayload(obj.toString());
            } catch (Exception ignored) {}
        }).start();
    }

    private void deliverIncomingPayload(String jsonPayload) {
        pendingIncomingFileJson = jsonPayload;
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript("window.__pocketIncomingFile?.(" + JSONObject.quote(jsonPayload) + ")", null);
            }
        });
    }

    private String queryDisplayName(Uri uri) {
        String name = null;
        try (Cursor c = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) name = c.getString(idx);
            }
        } catch (Exception ignored) {}
        if (name == null || name.trim().isEmpty()) {
            String seg = uri.getLastPathSegment();
            name = (seg != null && !seg.isEmpty()) ? seg : "shared-file";
        }
        return name;
    }

    private File writeCacheSharedFile(String filename, byte[] bytes) throws IOException {
        File dir = new File(getCacheDir(), "shared");
        if (!dir.exists()) dir.mkdirs();
        String safe = (filename != null ? filename : "shared-file").replaceAll("[^a-zA-Z0-9._-]", "_");
        if (safe.isEmpty()) safe = "shared-file";
        File out = new File(dir, safe);
        try (FileOutputStream fos = new FileOutputStream(out)) {
            fos.write(bytes);
        }
        return out;
    }

    private void resolveJs(String reqId, String jsonPayload) {
        runOnUiThread(() -> {
            if (webView == null) return;
            String escapedReq = JSONObject.quote(reqId);
            String escapedJson = JSONObject.quote(jsonPayload);
            webView.evaluateJavascript("window.__pocketAndroidResolve?.(" + escapedReq + "," + escapedJson + ")", null);
        });
    }

    private void dispatchNativeSensorFrame(String jsonFrame) {
        runOnUiThread(() -> {
            if (webView == null || !sensorsRequestedActive) return;
            webView.evaluateJavascript(
                    "window.__pocketSensorFrame && window.__pocketSensorFrame(" + jsonFrame + ")",
                    null
            );
        });
    }

    private void dispatchNativeNfcTransform(String jsonPayload) {
        runOnUiThread(() -> {
            if (webView == null) return;
            webView.evaluateJavascript(
                    "window.__pocketNfcTransform && window.__pocketNfcTransform(" + jsonPayload + ")",
                    null
            );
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

    private String resolveRouteFromIntent(Intent intent) {
        if (intent == null) return null;
        String transformTarget = NfcAndUsbHub.extractTransformTargetFromIntent(intent);
        if (transformTarget != null && !transformTarget.isEmpty()) {
            return "/?transform=" + transformTarget;
        }
        String direct = intent.getStringExtra("open_route");
        if (direct != null && direct.startsWith("/")) return direct;
        String feature = intent.getStringExtra("featureParam");
        if (feature != null) {
            if ("scan_note".equals(feature)) return "/?action=scan-note";
            if ("quick_note".equals(feature)) return "/?action=quick-note";
            if ("ask_wednesday".equals(feature)) return "/?action=wednesday";
            if ("daily_bible".equals(feature)) return "/?action=bible";
            if ("kid_mode".equals(feature)) return "/?action=kid-mode";
            if ("meridian".equals(feature)) return "/meridian";
            if ("meridian_vault".equals(feature)) return "/meridian/vault";
            if ("meridian_ledger".equals(feature)) return "/meridian/ledger";
            if ("meridian_maps".equals(feature)) return "/meridian/maps";
            if ("meridian_toolbox".equals(feature)) return "/meridian/toolbox";
            if ("meridian_scanner".equals(feature)) return "/meridian/scanner";
            if ("library".equals(feature)) return "/library";
            if ("parlor_arcade".equals(feature)) return "/?action=parlor-arcade";
            if ("today".equals(feature)) return "/?tab=today";
        }
        Uri data = intent.getData();
        if (data != null && "pocketpda".equals(data.getScheme())) {
            String host = data.getHost();
            String path = data.getPath();
            if ("meridian".equals(host)) {
                return (path != null && !path.isEmpty()) ? "/meridian" + path : "/meridian";
            }
            if ("library".equals(host)) return "/library";
            String act = data.getQueryParameter("action");
            if (act != null && !act.isEmpty()) return "/?action=" + act;
            String tab = data.getQueryParameter("tab");
            if (tab != null && !tab.isEmpty()) return "/?tab=" + tab;
        }
        return null;
    }

    private boolean isTelevisionDevice() {
        try {
            UiModeManager uiModeManager = (UiModeManager) getSystemService(UI_MODE_SERVICE);
            return uiModeManager != null && uiModeManager.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION;
        } catch (Exception ignored) {
            return false;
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
        if (lower.endsWith(".epub")) return "application/epub+zip";
        if (lower.endsWith(".pdf")) return "application/pdf";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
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

    // ==================== MARK III NATIVE LIVE-BUNDLE OTA ENGINE ====================

    private File getLiveWwwDir() {
        return new File(getFilesDir(), "live_www");
    }

    private File getOtaStagingDir() {
        return new File(getFilesDir(), "ota_staging");
    }

    private static boolean isSafeRelativePath(String relPath) {
        if (relPath == null || relPath.isEmpty()) return false;
        if (relPath.startsWith("/") || relPath.contains("\\") || relPath.contains("\0") || relPath.contains("..")) {
            return false;
        }
        String[] segments = relPath.split("/");
        for (String seg : segments) {
            if (seg.isEmpty() || ".".equals(seg) || "..".equals(seg)) return false;
        }
        return true;
    }

    private File resolveSafeLiveFile(String relPath) {
        if (!isSafeRelativePath(relPath)) return null;
        File liveDir = getLiveWwwDir();
        if (!liveDir.isDirectory()) return null;
        try {
            File target = new File(liveDir, relPath);
            String canonRoot = liveDir.getCanonicalPath() + File.separator;
            String canonTarget = target.getCanonicalPath();
            if (canonTarget.startsWith(canonRoot) && target.isFile()) {
                return target;
            }
        } catch (IOException ignored) {}
        return null;
    }

    private static void deleteRecursively(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] children = f.listFiles();
            if (children != null) {
                for (File c : children) deleteRecursively(c);
            }
        }
        //noinspection ResultOfMethodCallIgnored
        f.delete();
    }

    private static String readStreamToString(InputStream is) throws IOException {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = is.read(buf)) != -1) {
            baos.write(buf, 0, n);
        }
        return new String(baos.toByteArray(), StandardCharsets.UTF_8);
    }

    private InputStream openApkWebAsset(String relPath) throws IOException {
        try {
            return getAssets().open("www/" + relPath);
        } catch (IOException primary) {
            try {
                return getAssets().open("public/" + relPath);
            } catch (IOException ignored) {
                throw primary;
            }
        }
    }

    private static boolean isNonHtmlAssetPath(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
        if (lower.startsWith("books/") || lower.startsWith("packs/") || lower.startsWith("assets/")) {
            return true;
        }
        return lower.endsWith(".epub")
                || lower.endsWith(".pdf")
                || lower.endsWith(".json")
                || lower.endsWith(".wasm")
                || lower.endsWith(".mjs")
                || lower.endsWith(".js")
                || lower.endsWith(".css")
                || lower.endsWith(".png")
                || lower.endsWith(".jpg")
                || lower.endsWith(".jpeg")
                || lower.endsWith(".webp")
                || lower.endsWith(".webm")
                || lower.endsWith(".svg")
                || lower.endsWith(".woff2")
                || lower.endsWith(".ico");
    }

    private JSONObject readAssetJson(String assetPath) {
        String rel = assetPath.startsWith("www/") ? assetPath.substring(4) : assetPath;
        try (InputStream is = openApkWebAsset(rel)) {
            return new JSONObject(readStreamToString(is));
        } catch (Exception ignored) {
            return null;
        }
    }

    private JSONObject readFileJson(File file) {
        if (file == null || !file.isFile()) return null;
        try (InputStream is = new FileInputStream(file)) {
            return new JSONObject(readStreamToString(is));
        } catch (Exception ignored) {
            return null;
        }
    }

    private static int compareSemverStrings(String a, String b) {
        String ca = (a == null ? "0.0.0" : a.replaceFirst("^[vV]", ""));
        String cb = (b == null ? "0.0.0" : b.replaceFirst("^[vV]", ""));
        String[] pa = ca.split("\\.");
        String[] pb = cb.split("\\.");
        int len = Math.max(Math.max(pa.length, pb.length), 3);
        for (int i = 0; i < len; i++) {
            int va = 0;
            int vb = 0;
            try { if (i < pa.length) va = Integer.parseInt(pa[i].replaceAll("[^0-9].*$", "")); } catch (Exception ignored) {}
            try { if (i < pb.length) vb = Integer.parseInt(pb[i].replaceAll("[^0-9].*$", "")); } catch (Exception ignored) {}
            if (va > vb) return 1;
            if (va < vb) return -1;
        }
        return 0;
    }

    private static boolean isFirstBuildNewerOrEqual(JSONObject first, JSONObject second) {
        if (first == null) return false;
        if (second == null) return true;
        int cmp = compareSemverStrings(first.optString("version", "0.0.0"), second.optString("version", "0.0.0"));
        if (cmp > 0) return true;
        if (cmp < 0) return false;
        String t1 = first.optString("builtAt", "");
        String t2 = second.optString("builtAt", "");
        if (!t1.isEmpty() && !t2.isEmpty()) {
            return t1.compareTo(t2) >= 0;
        }
        return false;
    }

    private static boolean isRemoteStrictlyNewer(JSONObject remote, JSONObject active) {
        if (remote == null) return false;
        if (active == null) return true;
        String rHash = remote.optString("bundleHash", "");
        String aHash = active.optString("bundleHash", "");
        if (!rHash.isEmpty() && rHash.equals(aHash)) return false;

        int cmp = compareSemverStrings(remote.optString("version", "0.0.0"), active.optString("version", "0.0.0"));
        if (cmp > 0) return true;
        if (cmp < 0) return false;

        String rt = remote.optString("builtAt", "");
        String at = active.optString("builtAt", "");
        if (!rt.isEmpty() && !at.isEmpty()) {
            return rt.compareTo(at) > 0;
        }
        return !rHash.isEmpty() && !rHash.equals(aHash);
    }

    private void reconcileLiveBundleOnStartup() {
        try {
            File liveDir = getLiveWwwDir();
            SharedPreferences prefs = getSharedPreferences(OTA_PREFS, MODE_PRIVATE);

            long apkVersionCode = 0L;
            long apkLastUpdateTime = 0L;
            try {
                android.content.pm.PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
                if (pi != null) {
                    apkVersionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                            ? pi.getLongVersionCode()
                            : (long) pi.versionCode;
                    apkLastUpdateTime = pi.lastUpdateTime;
                }
            } catch (Exception ignored) {}

            long prevVersionCode = prefs.getLong("ota_apk_version_code", -1L);
            long prevLastUpdateTime = prefs.getLong("ota_apk_last_update_time", -1L);
            boolean apkWasUpdated = (apkVersionCode > 0L && apkVersionCode != prevVersionCode)
                    || (apkLastUpdateTime > 0L && apkLastUpdateTime != prevLastUpdateTime);

            if (apkWasUpdated) {
                prefs.edit()
                        .putLong("ota_apk_version_code", apkVersionCode)
                        .putLong("ota_apk_last_update_time", apkLastUpdateTime)
                        .apply();
            }

            if (!liveDir.isDirectory()) return;

            File liveIndex = new File(liveDir, "index.html");
            JSONObject liveVer = readFileJson(new File(liveDir, "version.json"));
            JSONObject apkVer = readAssetJson("www/version.json");

            // Wipe live_www if APK binary changed, incomplete, or installed APK version is newer/equal
            if (apkWasUpdated || !liveIndex.isFile() || liveVer == null || isFirstBuildNewerOrEqual(apkVer, liveVer)) {
                deleteRecursively(liveDir);
                prefs.edit().putBoolean("ota_boot_pending", false).putInt("ota_boot_fails", 0).apply();
                return;
            }

            // Self-healing 2-strike boot watchdog for live OTA bundles
            boolean pending = prefs.getBoolean("ota_boot_pending", false);
            int fails = prefs.getInt("ota_boot_fails", 0);
            if (pending) {
                fails += 1;
                if (fails >= 2) {
                    deleteRecursively(liveDir);
                    prefs.edit()
                            .putBoolean("ota_boot_pending", false)
                            .putInt("ota_boot_fails", 0)
                            .putString("ota_last_error", "Rolled back unconfirmed OTA bundle to built-in APK.")
                            .apply();
                    return;
                }
                prefs.edit().putInt("ota_boot_fails", fails).apply();
            } else {
                prefs.edit().putBoolean("ota_boot_pending", true).apply();
            }
        } catch (Exception ignored) {}
    }

    private static String sha256OfStream(InputStream is) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] buf = new byte[8192];
        int n;
        while ((n = is.read(buf)) != -1) {
            md.update(buf, 0, n);
        }
        byte[] digest = md.digest();
        StringBuilder sb = new StringBuilder(digest.length * 2);
        for (byte b : digest) {
            sb.append(String.format(Locale.US, "%02x", b));
        }
        return sb.toString();
    }

    private String sha256OfFile(File file) {
        if (file == null || !file.isFile()) return "";
        try (InputStream is = new FileInputStream(file)) {
            return sha256OfStream(is);
        } catch (Exception ignored) {
            return "";
        }
    }

    private String sha256OfAsset(String assetPath) {
        String rel = assetPath.startsWith("www/") ? assetPath.substring(4) : assetPath;
        try (InputStream is = openApkWebAsset(rel)) {
            return sha256OfStream(is);
        } catch (Exception ignored) {
            return "";
        }
    }

    private static void copyStreamToFile(InputStream is, File dest) throws IOException {
        File parent = dest.getParentFile();
        if (parent != null && !parent.exists()) {
            //noinspection ResultOfMethodCallIgnored
            parent.mkdirs();
        }
        try (FileOutputStream fos = new FileOutputStream(dest)) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) != -1) {
                fos.write(buf, 0, n);
            }
        }
    }

    private static String downloadAndVerifySha256(String urlStr, File dest, String expectedSha256) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(25000);
        conn.setUseCaches(false);
        conn.setRequestProperty("Cache-Control", "no-cache");
        int code = conn.getResponseCode();
        if (code < 200 || code >= 300) {
            conn.disconnect();
            throw new IOException("HTTP " + code + " fetching " + urlStr);
        }
        File parent = dest.getParentFile();
        if (parent != null && !parent.exists()) {
            //noinspection ResultOfMethodCallIgnored
            parent.mkdirs();
        }
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream is = new BufferedInputStream(conn.getInputStream());
             FileOutputStream fos = new FileOutputStream(dest)) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) != -1) {
                md.update(buf, 0, n);
                fos.write(buf, 0, n);
            }
        } finally {
            conn.disconnect();
        }
        byte[] digest = md.digest();
        StringBuilder sb = new StringBuilder(digest.length * 2);
        for (byte b : digest) sb.append(String.format(Locale.US, "%02x", b));
        String actual = sb.toString();
        if (expectedSha256 != null && !expectedSha256.isEmpty() && !expectedSha256.equalsIgnoreCase(actual)) {
            throw new IOException("SHA-256 mismatch for " + dest.getName());
        }
        return actual;
    }

    private JSONObject buildActiveOtaInfo() {
        File liveDir = getLiveWwwDir();
        boolean hasLive = liveDir.isDirectory() && new File(liveDir, "index.html").isFile();
        JSONObject liveVer = hasLive ? readFileJson(new File(liveDir, "version.json")) : null;
        JSONObject liveManifest = hasLive ? readFileJson(new File(liveDir, "ota-manifest.json")) : null;
        JSONObject apkVer = readAssetJson("www/version.json");
        JSONObject apkManifest = readAssetJson("www/ota-manifest.json");

        JSONObject activeVer = hasLive && liveVer != null ? liveVer : apkVer;
        JSONObject activeMan = hasLive && liveManifest != null ? liveManifest : apkManifest;

        SharedPreferences prefs = getSharedPreferences(OTA_PREFS, MODE_PRIVATE);
        JSONObject out = new JSONObject();
        try {
            out.put("source", hasLive ? "live_www" : "apk_assets");
            out.put("version", activeVer != null ? activeVer.optString("version", "4.0.0") : "4.0.0");
            out.put("codename", activeVer != null ? activeVer.optString("codename", "Mark IV") : "Mark IV");
            out.put("builtAt", activeVer != null ? activeVer.optString("builtAt", "") : "");
            out.put("bundleHash", activeMan != null ? activeMan.optString("bundleHash", "") : "");
            out.put("apkVersion", apkVer != null ? apkVer.optString("version", "4.0.0") : "4.0.0");
            out.put("apkBuiltAt", apkVer != null ? apkVer.optString("builtAt", "") : "");
            out.put("remoteBaseUrl", prefs.getString("ota_remote_base_url", DEFAULT_OTA_ORIGIN));
            out.put("lastCheckedAt", prefs.getLong("ota_last_checked_at", 0L));
            out.put("lastUpdatedAt", prefs.getLong("ota_last_updated_at", 0L));
            out.put("lastError", prefs.getString("ota_last_error", ""));
        } catch (JSONException ignored) {}
        return out;
    }

    private void runOtaSync(String reqId, String rawBaseUrl) {
        if (!otaSyncRunning.compareAndSet(false, true)) {
            resolveJs(reqId, jsonError("An update sync is already in progress."));
            return;
        }
        new Thread(() -> {
            File stagingDir = getOtaStagingDir();
            SharedPreferences prefs = getSharedPreferences(OTA_PREFS, MODE_PRIVATE);
            try {
                String baseUrl = (rawBaseUrl != null && !rawBaseUrl.trim().isEmpty())
                        ? rawBaseUrl.trim().replaceAll("/+$", "")
                        : DEFAULT_OTA_ORIGIN;
                if (!baseUrl.startsWith("https://") && !baseUrl.startsWith("http://")) {
                    baseUrl = "https://" + baseUrl;
                }
                prefs.edit().putString("ota_remote_base_url", baseUrl).apply();

                String manifestUrl = baseUrl + "/ota-manifest.json?t=" + System.currentTimeMillis();
                HttpURLConnection conn = (HttpURLConnection) new URL(manifestUrl).openConnection();
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(20000);
                conn.setUseCaches(false);
                conn.setRequestProperty("Cache-Control", "no-cache");
                int code = conn.getResponseCode();
                if (code < 200 || code >= 300) {
                    conn.disconnect();
                    throw new IOException("Live manifest unavailable (HTTP " + code + ").");
                }
                String manifestBody;
                try (InputStream is = conn.getInputStream()) {
                    manifestBody = readStreamToString(is);
                } finally {
                    conn.disconnect();
                }

                JSONObject remoteManifest = new JSONObject(manifestBody);
                JSONArray files = remoteManifest.optJSONArray("files");
                if (files == null || files.length() == 0) {
                    throw new IOException("Live OTA manifest has no files.");
                }

                JSONObject activeInfo = buildActiveOtaInfo();
                long now = System.currentTimeMillis();
                prefs.edit().putLong("ota_last_checked_at", now).putString("ota_last_error", "").apply();

                if (!isRemoteStrictlyNewer(remoteManifest, activeInfo)) {
                    JSONObject res = new JSONObject();
                    res.put("ok", true);
                    res.put("updated", false);
                    res.put("upToDate", true);
                    res.put("source", activeInfo.optString("source"));
                    res.put("activeVersion", activeInfo.optString("version"));
                    res.put("activeBuiltAt", activeInfo.optString("builtAt"));
                    res.put("remoteVersion", remoteManifest.optString("version"));
                    res.put("remoteBuiltAt", remoteManifest.optString("builtAt"));
                    resolveJs(reqId, res.toString());
                    return;
                }

                // Stage new bundle atomically
                deleteRecursively(stagingDir);
                if (!stagingDir.mkdirs()) {
                    throw new IOException("Could not create OTA staging directory.");
                }

                int downloadedFiles = 0;
                long downloadedBytes = 0;

                // 1. Core shell + Vite assets (delta-skip identical local/APK files)
                for (int i = 0; i < files.length(); i++) {
                    JSONObject entry = files.getJSONObject(i);
                    String relPath = entry.optString("path", "");
                    String expectedSha = entry.optString("sha256", "");
                    long expectedBytes = entry.optLong("bytes", 0L);
                    if (!isSafeRelativePath(relPath) || expectedSha.isEmpty()) {
                        throw new IOException("Unsafe or invalid manifest path: " + relPath);
                    }
                    File destFile = new File(stagingDir, relPath);
                    File existingLive = resolveSafeLiveFile(relPath);
                    if (existingLive != null && expectedSha.equalsIgnoreCase(sha256OfFile(existingLive))) {
                        try (InputStream is = new FileInputStream(existingLive)) {
                            copyStreamToFile(is, destFile);
                        }
                        continue;
                    }
                    if (expectedSha.equalsIgnoreCase(sha256OfAsset("www/" + relPath))) {
                        try (InputStream is = openApkWebAsset(relPath)) {
                            copyStreamToFile(is, destFile);
                        }
                        continue;
                    }
                    String fileUrl = baseUrl + "/" + relPath + "?h=" + expectedSha.substring(0, Math.min(10, expectedSha.length()));
                    downloadAndVerifySha256(fileUrl, destFile, expectedSha);
                    downloadedFiles++;
                    downloadedBytes += (destFile.length() > 0 ? destFile.length() : expectedBytes);
                }

                // 2. Optional offline packs (only download if changed vs baked-in APK or existing live_www)
                JSONArray packs = remoteManifest.optJSONArray("packs");
                if (packs != null) {
                    for (int i = 0; i < packs.length(); i++) {
                        JSONObject entry = packs.getJSONObject(i);
                        String relPath = entry.optString("path", "");
                        String expectedSha = entry.optString("sha256", "");
                        if (!isSafeRelativePath(relPath) || expectedSha.isEmpty()) continue;

                        if (expectedSha.equalsIgnoreCase(sha256OfAsset("www/" + relPath))) {
                            continue;
                        }
                        File destFile = new File(stagingDir, relPath);
                        File existingLive = resolveSafeLiveFile(relPath);
                        if (existingLive != null && expectedSha.equalsIgnoreCase(sha256OfFile(existingLive))) {
                            try (InputStream is = new FileInputStream(existingLive)) {
                                copyStreamToFile(is, destFile);
                            }
                            continue;
                        }
                        String fileUrl = baseUrl + "/" + relPath + "?h=" + expectedSha.substring(0, Math.min(10, expectedSha.length()));
                        downloadAndVerifySha256(fileUrl, destFile, expectedSha);
                        downloadedFiles++;
                        downloadedBytes += destFile.length();
                    }
                }

                try (FileOutputStream fos = new FileOutputStream(new File(stagingDir, "ota-manifest.json"))) {
                    fos.write(manifestBody.getBytes(StandardCharsets.UTF_8));
                }

                if (!new File(stagingDir, "index.html").isFile()) {
                    throw new IOException("Staged OTA bundle is missing index.html.");
                }

                File liveDir = getLiveWwwDir();
                File prevDir = new File(getFilesDir(), "live_www_prev");
                deleteRecursively(prevDir);
                boolean hadLive = liveDir.exists();
                if (hadLive && !liveDir.renameTo(prevDir)) {
                    throw new IOException("Could not prepare live bundle swap.");
                }
                if (!stagingDir.renameTo(liveDir)) {
                    if (hadLive && prevDir.exists()) {
                        //noinspection ResultOfMethodCallIgnored
                        prevDir.renameTo(liveDir);
                    }
                    throw new IOException("Could not commit new live bundle.");
                }
                deleteRecursively(prevDir);

                prefs.edit()
                        .putLong("ota_last_updated_at", System.currentTimeMillis())
                        .putBoolean("ota_boot_pending", true)
                        .putInt("ota_boot_fails", 0)
                        .putString("ota_last_error", "")
                        .apply();

                runOnUiThread(() -> {
                    if (webView != null) {
                        webView.clearCache(true);
                    }
                });

                JSONObject res = new JSONObject();
                res.put("ok", true);
                res.put("updated", true);
                res.put("downloadedFiles", downloadedFiles);
                res.put("downloadedBytes", downloadedBytes);
                res.put("remoteVersion", remoteManifest.optString("version", "4.0.0"));
                res.put("remoteBuiltAt", remoteManifest.optString("builtAt", ""));
                res.put("codename", remoteManifest.optString("codename", "Mark IV"));
                res.put("source", "live_www");
                resolveJs(reqId, res.toString());
            } catch (Exception e) {
                deleteRecursively(stagingDir);
                String msg = e.getMessage() != null ? e.getMessage() : "OTA update failed.";
                prefs.edit().putString("ota_last_error", msg).apply();
                resolveJs(reqId, jsonError(msg));
            } finally {
                otaSyncRunning.set(false);
            }
        }).start();
    }

    private class AndroidBridge {
        @JavascriptInterface
        public boolean isTvDevice() {
            return isTelevisionDevice();
        }

        @JavascriptInterface
        public boolean isAndroidApp() {
            return true;
        }

        @JavascriptInterface
        public String getAppVersion() {
            return buildActiveOtaInfo().optString("version", "4.0.0");
        }

        @JavascriptInterface
        public void confirmBootOk() {
            try {
                SharedPreferences prefs = getSharedPreferences(OTA_PREFS, MODE_PRIVATE);
                prefs.edit().putBoolean("ota_boot_pending", false).putInt("ota_boot_fails", 0).apply();
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public String getOtaStatusJson() {
            return buildActiveOtaInfo().toString();
        }

        @JavascriptInterface
        public void checkAndApplyOtaUpdate(String reqId, String remoteBaseUrl) {
            runOtaSync(reqId, remoteBaseUrl);
        }

        @JavascriptInterface
        public void updateHomeWidget(String jsonPayload) {
            runOnUiThread(() -> {
                Context ctx = getApplicationContext();
                PocketWidgetProvider.saveWidgetDataAndRefresh(ctx, jsonPayload);
                ReminderReceiver.refreshLockScreenUtilityBarIfEnabled(ctx);
            });
        }

        @JavascriptInterface
        public void setLockScreenUtilityBar(boolean enabled, String jsonPayload) {
            runOnUiThread(() -> ReminderReceiver.updateLockScreenUtilityBar(
                    getApplicationContext(),
                    enabled,
                    jsonPayload
            ));
        }

        @JavascriptInterface
        public void reloadLiveApp() {
            runOnUiThread(() -> {
                if (webView != null) {
                    webView.clearCache(true);
                    webView.loadUrl(APP_ORIGIN + "/");
                }
            });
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
        public void scheduleNativeAlert(int requestCode, String id, String title, String body, long triggerAtMillis, boolean isDaily) {
            ReminderReceiver.scheduleNativeAlert(getApplicationContext(), requestCode, id, title, body, triggerAtMillis, isDaily);
        }

        @JavascriptInterface
        public void cancelNativeAlert(int requestCode) {
            ReminderReceiver.cancelNativeAlert(getApplicationContext(), requestCode);
        }

        @JavascriptInterface
        public void dismissNotification(String id, long triggerAtMs) {
            ReminderReceiver.dismissNotification(getApplicationContext(), id, triggerAtMs);
        }

        @JavascriptInterface
        public void saveExportFile(String filename, String mimeType, String content) {
            runOnUiThread(() -> {
                pendingExportContent = content;
                pendingExportBinary = false;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType(mimeType != null && !mimeType.isEmpty() ? mimeType : "application/octet-stream");
                intent.putExtra(Intent.EXTRA_TITLE, filename != null ? filename : "export.txt");
                try {
                    startActivityForResult(intent, REQ_EXPORT_FILE);
                } catch (ActivityNotFoundException e) {
                    pendingExportContent = null;
                    pendingExportBinary = false;
                    Toast.makeText(MainActivity.this, "No file picker available", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void saveBinaryFile(String filename, String mimeType, String base64) {
            runOnUiThread(() -> {
                pendingExportContent = base64;
                pendingExportBinary = true;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType(mimeType != null && !mimeType.isEmpty() ? mimeType : "application/octet-stream");
                intent.putExtra(Intent.EXTRA_TITLE, filename != null ? filename : "export.bin");
                try {
                    startActivityForResult(intent, REQ_EXPORT_FILE);
                } catch (ActivityNotFoundException e) {
                    pendingExportContent = null;
                    pendingExportBinary = false;
                    Toast.makeText(MainActivity.this, "No file picker available", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public boolean shareFileOrText(String title, String text, String filename, String mimeType, String base64Content) {
            try {
                Intent sendIntent = new Intent(Intent.ACTION_SEND);
                if (title != null && !title.isEmpty()) sendIntent.putExtra(Intent.EXTRA_SUBJECT, title);
                if (text != null && !text.isEmpty()) sendIntent.putExtra(Intent.EXTRA_TEXT, text);

                if (base64Content != null && !base64Content.isEmpty() && filename != null && !filename.isEmpty()) {
                    byte[] bytes = Base64.decode(base64Content, Base64.DEFAULT);
                    File file = writeCacheSharedFile(filename, bytes);
                    Uri uri = LocalFileProvider.getUriForFile(MainActivity.this, file);
                    sendIntent.setType(mimeType != null && !mimeType.isEmpty() ? mimeType : "application/octet-stream");
                    sendIntent.putExtra(Intent.EXTRA_STREAM, uri);
                    sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                } else {
                    sendIntent.setType("text/plain");
                }
                startActivity(Intent.createChooser(sendIntent, title != null && !title.isEmpty() ? title : "Share from Pocket PDA"));
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean openExternalFile(String filename, String mimeType, String base64Content) {
            try {
                if (base64Content == null || filename == null) return false;
                byte[] bytes = Base64.decode(base64Content, Base64.DEFAULT);
                File file = writeCacheSharedFile(filename, bytes);
                Uri uri = LocalFileProvider.getUriForFile(MainActivity.this, file);
                Intent viewIntent = new Intent(Intent.ACTION_VIEW);
                viewIntent.setDataAndType(uri, mimeType != null && !mimeType.isEmpty() ? mimeType : "*/*");
                viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(Intent.createChooser(viewIntent, "Open " + filename));
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void recognizeInk(String reqId, String strokesJson) {
            runInkRecognition(reqId, strokesJson);
        }

        @JavascriptInterface
        public boolean isPageOcrAvailable() {
            return true;
        }

        @JavascriptInterface
        public void recognizePageImage(String reqId, String base64Jpeg) {
            runPageOcr(reqId, base64Jpeg);
        }

        @JavascriptInterface
        public boolean hasNotificationPermission() {
            return Build.VERSION.SDK_INT < 33
                    || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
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

        @JavascriptInterface
        public void requestCalendarImport(String reqId) {
            runOnUiThread(() -> {
                if (checkSelfPermission(Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED) {
                    readDeviceCalendar(reqId);
                    return;
                }
                pendingCalendarReqId = reqId;
                requestPermissions(new String[]{Manifest.permission.READ_CALENDAR}, REQ_CALENDAR_PERM);
            });
        }

        @JavascriptInterface
        public boolean isTtsAvailable() {
            return tts != null;
        }

        @JavascriptInterface
        public boolean speakText(String utteranceId, String text, String bcp47Lang, float rate) {
            return speakText(utteranceId, text, bcp47Lang, rate, 1.0f, false);
        }

        @JavascriptInterface
        public boolean speakText(String utteranceId, String text, String bcp47Lang, float rate, float pitch, boolean preferMale) {
            if (tts == null || text == null || text.trim().isEmpty()) return false;
            try {
                Locale loc = (bcp47Lang != null && !bcp47Lang.isEmpty())
                        ? Locale.forLanguageTag(bcp47Lang.replace('_', '-'))
                        : Locale.US;
                int langStatus = tts.isLanguageAvailable(loc);
                if (langStatus >= TextToSpeech.LANG_AVAILABLE) {
                    tts.setLanguage(loc);
                }
                if (preferMale && Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    try {
                        Voice bestVoice = null;
                        int bestScore = -999;
                        for (Voice v : tts.getVoices()) {
                            if (v == null || v.getLocale() == null) continue;
                            if (!v.getLocale().getLanguage().equalsIgnoreCase(loc.getLanguage())) continue;
                            String vn = v.getName() != null ? v.getName().toLowerCase(Locale.ROOT) : "";
                            int score = 0;
                            if (v.getLocale().getCountry().equalsIgnoreCase(loc.getCountry())) score += 3;
                            if (vn.contains("male") || vn.contains("iom") || vn.contains("tpd") || vn.contains("iol") || vn.contains("gbd") || vn.contains("man")) score += 10;
                            if (vn.contains("female") || vn.contains("sfg") || vn.contains("tpf") || vn.contains("iob")) score -= 10;
                            if (!v.isNetworkConnectionRequired()) score += 2;
                            if (v.getQuality() >= Voice.QUALITY_HIGH) score += 2;
                            if (score > bestScore) {
                                bestScore = score;
                                bestVoice = v;
                            }
                        }
                        if (bestVoice != null) {
                            tts.setVoice(bestVoice);
                        }
                    } catch (Exception ignored) {}
                }
                tts.setSpeechRate(Math.max(0.5f, Math.min(2.0f, rate)));
                tts.setPitch(Math.max(0.7f, Math.min(1.4f, pitch > 0 ? pitch : 1.0f)));
                Bundle params = new Bundle();
                params.putString(TextToSpeech.Engine.KEY_PARAM_UTTERANCE_ID, utteranceId);
                int code = tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, utteranceId);
                return code == TextToSpeech.SUCCESS;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void stopSpeaking() {
            if (tts != null) {
                try {
                    tts.stop();
                } catch (Exception ignored) {}
            }
        }

        @JavascriptInterface
        public boolean isSpeechRecognitionAvailable() {
            return SpeechRecognizer.isRecognitionAvailable(MainActivity.this);
        }

        @JavascriptInterface
        public void startVoiceListen(String reqId, String bcp47Lang) {
            pendingVoiceLang = bcp47Lang != null && !bcp47Lang.isEmpty() ? bcp47Lang : "en-US";
            runOnUiThread(() -> {
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    startVoiceRecognitionNow(reqId, pendingVoiceLang);
                    return;
                }
                pendingVoiceReqId = reqId;
                requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_AUDIO_PERM);
            });
        }

        @JavascriptInterface
        public void stopVoiceListen() { runOnUiThread(() -> releaseSpeechRecognizer()); }

        @JavascriptInterface
        public void prepareAudioCapture() { if (tts != null) { try { tts.stop(); } catch (Exception ignored) {} } runOnUiThread(() -> releaseSpeechRecognizer()); }

        @JavascriptInterface
        public String consumePendingIncomingFile() {
            String out = pendingIncomingFileJson;
            pendingIncomingFileJson = null;
            return out != null ? out : "";
        }

        // =====================================================================
        // WAVE B HARDWARE BRIDGE: Pixel 6 Sensors, Titan M2 Vault, NFC & USB OTG
        // =====================================================================

        @JavascriptInterface
        public String getHardwareCapabilitiesJson() {
            try {
                JSONObject out = new JSONObject();
                out.put("sensors", new JSONObject(pixelSensorHub != null ? pixelSensorHub.getCapabilitiesJson() : "{}"));
                out.put("biometric", new JSONObject(TitanBiometricVault.getStatusJson(MainActivity.this)));
                out.put("nfc", new JSONObject(NfcAndUsbHub.getNfcStatusJson(MainActivity.this)));
                out.put("usbOtg", new JSONObject(NfcAndUsbHub.getUsbDevicesJson(MainActivity.this)));
                out.put("dreamServiceSupported", true);
                return out.toString();
            } catch (Exception e) {
                return "{\"dreamServiceSupported\":true}";
            }
        }

        @JavascriptInterface
        public void startNativeSensors() {
            sensorsRequestedActive = true;
            runOnUiThread(() -> {
                if (pixelSensorHub != null) {
                    pixelSensorHub.start(MainActivity.this::dispatchNativeSensorFrame);
                }
            });
        }

        @JavascriptInterface
        public void stopNativeSensors() {
            sensorsRequestedActive = false;
            runOnUiThread(() -> {
                if (pixelSensorHub != null) {
                    pixelSensorHub.stop();
                }
            });
        }

        @JavascriptInterface
        public String getBiometricVaultStatusJson() {
            return TitanBiometricVault.getStatusJson(MainActivity.this);
        }

        @JavascriptInterface
        public void enrollBiometricVaultKey(String reqId, String passphrase) {
            runOnUiThread(() -> TitanBiometricVault.enrollPassphrase(
                    MainActivity.this,
                    passphrase,
                    jsonResult -> resolveJs(reqId, jsonResult)
            ));
        }

        @JavascriptInterface
        public void unlockBiometricVaultKey(String reqId) {
            runOnUiThread(() -> TitanBiometricVault.unlockPassphrase(
                    MainActivity.this,
                    jsonResult -> resolveJs(reqId, jsonResult)
            ));
        }

        @JavascriptInterface
        public void clearBiometricVaultKey() {
            TitanBiometricVault.clearWrappedKey(MainActivity.this);
        }

        @JavascriptInterface
        public void armNfcWrite(String reqId, String uriPayload) {
            if (nfcAndUsbHub != null) {
                nfcAndUsbHub.armWrite(reqId, uriPayload);
            }
        }

        @JavascriptInterface
        public void cancelNfcWrite() {
            if (nfcAndUsbHub != null) {
                nfcAndUsbHub.cancelWrite();
            }
        }

        @JavascriptInterface
        public String getUsbOtgDevicesJson() {
            return NfcAndUsbHub.getUsbDevicesJson(MainActivity.this);
        }

        @JavascriptInterface
        public void pickUsbOtgArkFolder(String reqId) {
            runOnUiThread(() -> {
                pendingUsbTreeReqId = reqId;
                try {
                    startActivityForResult(NfcAndUsbHub.createOpenTreeIntent(), REQ_USB_OTG_TREE);
                } catch (Exception e) {
                    pendingUsbTreeReqId = null;
                    resolveJs(reqId, jsonError("Unable to open USB-C OTG folder picker."));
                }
            });
        }

        @JavascriptInterface
        public void writeUsbOtgArkFile(String reqId, String filename, String mimeType, String content) {
            new Thread(() -> {
                String res = NfcAndUsbHub.writeFileToSavedTree(MainActivity.this, filename, mimeType, content);
                resolveJs(reqId, res);
            }).start();
        }

        @JavascriptInterface
        public void openExhibitionDreamSettings() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Settings.ACTION_DREAM_SETTINGS));
                } catch (Exception e) {
                    try {
                        startActivity(new Intent(Settings.ACTION_DISPLAY_SETTINGS));
                    } catch (Exception ignored) {}
                }
            });
        }

        @JavascriptInterface
        public void openNfcSettings() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Settings.ACTION_NFC_SETTINGS));
                } catch (Exception e) {
                    try {
                        startActivity(new Intent(Settings.ACTION_SETTINGS));
                    } catch (Exception ignored) {}
                }
            });
        }
    }
}
