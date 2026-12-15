package com.olira45.pocketlibrary;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.service.dreams.DreamService;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

public class PocketExhibitionDreamService extends DreamService {
    private static final String APP_ORIGIN = "https://pocket-library.local";
    private WebView webView;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    public void onAttachedToWindow() {
        super.onAttachedToWindow();
        setInteractive(true);
        setFullscreen(true);
        setScreenBright(false);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#040908"));

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setSupportZoom(false);
        settings.setMediaPlaybackRequiresUserGesture(false);

        webView.addJavascriptInterface(new ExhibitionBridge(), "AndroidBridge");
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

                File liveFile = resolveSafeLiveFile(path);
                if (liveFile != null) {
                    try {
                        return new WebResourceResponse(guessMime(path), "UTF-8", 200, "OK", noCacheHeaders, new FileInputStream(liveFile));
                    } catch (IOException ignored) {}
                }

                try {
                    InputStream stream = openApkWebAsset(path);
                    return new WebResourceResponse(guessMime(path), "UTF-8", 200, "OK", noCacheHeaders, stream);
                } catch (IOException e) {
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
        });

        setContentView(webView);
        webView.loadUrl(APP_ORIGIN + "/?mode=exhibition");
    }

    @Override
    public void onDreamingStopped() {
        super.onDreamingStopped();
        cleanupWebView();
    }

    @Override
    public void onDetachedFromWindow() {
        cleanupWebView();
        super.onDetachedFromWindow();
    }

    private void cleanupWebView() {
        if (webView != null) {
            try {
                webView.stopLoading();
                webView.loadUrl("about:blank");
                webView.destroy();
            } catch (Exception ignored) {}
            webView = null;
        }
    }

    private class ExhibitionBridge {
        @JavascriptInterface
        public boolean isAndroidApp() {
            return true;
        }

        @JavascriptInterface
        public void exitExhibition() {
            mainHandler.post(PocketExhibitionDreamService.this::finish);
        }

        @JavascriptInterface
        public void openMainPocketPda() {
            mainHandler.post(() -> {
                try {
                    Intent launch = new Intent(PocketExhibitionDreamService.this, MainActivity.class);
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                    startActivity(launch);
                } catch (Exception ignored) {}
                finish();
            });
        }
    }

    private File resolveSafeLiveFile(String relPath) {
        if (!isSafeRelativePath(relPath)) return null;
        File liveDir = new File(getFilesDir(), "live_www");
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
                || lower.endsWith(".svg")
                || lower.endsWith(".woff2");
    }

    private static String guessMime(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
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
}
