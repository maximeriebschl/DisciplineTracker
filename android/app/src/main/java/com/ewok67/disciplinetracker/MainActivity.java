package com.ewok67.disciplinetracker;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;

/**
 * Thin native shell: hosts the single-file web app (index.html) in a WebView
 * and triggers the GitHub-release update check on launch.
 */
public class MainActivity extends Activity {

    private static final int REQUEST_EXPORT = 4101;
    private static final int REQUEST_IMPORT = 4102;
    private static final int MAX_IMPORT_BYTES = 5 * 1024 * 1024;

    private WebView webView;
    private String pendingExportJson;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        webView.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        // localStorage persistence — required, the app stores all data there
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        // Lock the WebView down to the bundled local assets only. The app never needs
        // web access: updates are downloaded natively by UpdateChecker, backups use SAF.
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setBlockNetworkLoads(true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !isAllowedAssetUrl(request.getUrl());
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (isAllowedAssetUrl(request.getUrl())) {
                    return null;
                }
                return new WebResourceResponse(
                        "text/plain",
                        "utf-8",
                        403,
                        "Forbidden",
                        new HashMap<String, String>(),
                        new ByteArrayInputStream(new byte[0])
                );
            }
        });

        setContentView(webView);

        // Bridge: lets the web app trigger a manual (unthrottled) update check
        // and read the installed version from settings.
        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void checkForUpdate() {
                UpdateChecker.check(MainActivity.this, statusListener, true);
            }

            @JavascriptInterface
            public String getVersion() {
                return BuildConfig.VERSION_NAME;
            }

            @JavascriptInterface
            public void exportData(final String json) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        pendingExportJson = json;
                        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                        intent.addCategory(Intent.CATEGORY_OPENABLE);
                        intent.setType("application/json");
                        intent.putExtra(Intent.EXTRA_TITLE, "disciplinetracker-backup.json");
                        try {
                            startActivityForResult(intent, REQUEST_EXPORT);
                        } catch (Exception e) {
                            pendingExportJson = null;
                            sendExportResult(false, "No file picker available");
                        }
                    }
                });
            }

            @JavascriptInterface
            public void importData() {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                        intent.addCategory(Intent.CATEGORY_OPENABLE);
                        intent.setType("*/*");
                        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                                "application/json", "text/plain", "application/octet-stream"
                        });
                        try {
                            startActivityForResult(intent, REQUEST_IMPORT);
                        } catch (Exception e) {
                            sendImportResult(null, "No file picker available");
                        }
                    }
                });
            }
        }, "AndroidBridge");

        if (savedInstanceState == null) {
            webView.loadUrl("file:///android_asset/index.html");
        } else {
            webView.restoreState(savedInstanceState);
        }

        // automatic, throttled check on launch
        UpdateChecker.check(this, statusListener, false);
    }

    /** Only bundled files under file:///android_asset/ may load or be navigated to. */
    private static boolean isAllowedAssetUrl(Uri uri) {
        if (uri == null) return false;
        if (!"file".equals(uri.getScheme())) return false;
        String path = uri.getPath();
        if (path == null || !path.startsWith("/android_asset/")) return false;
        if (path.contains("/../") || path.endsWith("/..") || path.contains("/./") || path.contains("\\")) return false;
        return true;
    }

    /** Forwards update status (checking/latest/update-found/error) into the web UI. */
    private final UpdateChecker.Listener statusListener = new UpdateChecker.Listener() {
        @Override
        public void onStatus(final String status) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (webView != null) {
                        webView.evaluateJavascript(
                                "window.__onUpdateStatus && window.__onUpdateStatus('"
                                        + status + "')", null);
                    }
                }
            });
        }
    };

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_EXPORT) {
            if (resultCode != RESULT_OK || data == null || data.getData() == null) {
                pendingExportJson = null;
                sendExportResult(false, "cancelled");
                return;
            }
            String json = pendingExportJson == null ? "" : pendingExportJson;
            pendingExportJson = null;
            writeExport(data.getData(), json);
        } else if (requestCode == REQUEST_IMPORT) {
            if (resultCode != RESULT_OK || data == null || data.getData() == null) {
                sendImportResult(null, "cancelled");
                return;
            }
            readImport(data.getData());
        }
    }

    private void writeExport(Uri uri, String json) {
        try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
            if (out == null) throw new IllegalStateException("stream unavailable");
            out.write(json.getBytes(StandardCharsets.UTF_8));
            out.flush();
            sendExportResult(true, "Backup saved.");
        } catch (Exception e) {
            sendExportResult(false, "Could not write the file");
        }
    }

    private void readImport(Uri uri) {
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) throw new IllegalStateException("stream unavailable");
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            byte[] chunk = new byte[8192];
            int read;
            int total = 0;
            while ((read = in.read(chunk)) != -1) {
                total += read;
                if (total > MAX_IMPORT_BYTES) {
                    sendImportResult(null, "File is too large");
                    return;
                }
                buffer.write(chunk, 0, read);
            }
            sendImportResult(new String(buffer.toByteArray(), StandardCharsets.UTF_8), null);
        } catch (Exception e) {
            sendImportResult(null, "Could not read the file");
        }
    }

    private void sendExportResult(final boolean ok, final String message) {
        final String js = "window.__onExportResult && window.__onExportResult("
                + ok + "," + JSONObject.quote(message) + ")";
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (webView != null) webView.evaluateJavascript(js, null);
            }
        });
    }

    private void sendImportResult(final String text, final String error) {
        final String js = "window.__onImportData && window.__onImportData("
                + (text == null ? "null" : JSONObject.quote(text)) + ","
                + (error == null ? "null" : JSONObject.quote(error)) + ")";
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (webView != null) webView.evaluateJavascript(js, null);
            }
        });
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
