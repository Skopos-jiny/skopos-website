package kr.skopos.app;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import org.json.JSONObject;

/**
 * 스코포스 앱의 틀.
 *
 * 화면은 skopos.kr 을 그대로 불러온다(capacitor.config.json 의 server.url).
 * 앱에서만 필요한 동작(스토어 결제, PDF 저장, 뒤로 가기 등)은 "앱 전용 스크립트"(skopos-app.js)에 있다.
 * 이 스크립트는 두 곳에 있다.
 *   1) 앱 안에 넣어 둔 것(assets/public/app/skopos-app.js)
 *   2) 사이트에 올려 둔 것(https://skopos.kr/app/skopos-app.js)
 * 둘 중 판 번호가 높은 쪽을 쓴다. 그래서 사이트 화면이 바뀌어도 사이트의 스크립트만 고치면 되고,
 * 사이트의 스크립트를 못 받아도 앱 안의 것으로 동작한다.
 */
public class MainActivity extends BridgeActivity {

    private static final String SITE_ORIGIN = "https://skopos.kr";
    private static final String LOADER_ASSET = "public/app/loader.js";
    private static final String BUNDLED_SCRIPT_ASSET = "public/app/skopos-app.js";
    private static final String ERROR_PAGE_PREFIX = "https://localhost/";

    private String readAsset(String name) {
        try (InputStream in = getAssets().open(name); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[16 * 1024];
            int read;
            while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
            return out.toString(StandardCharsets.UTF_8.name());
        } catch (Exception e) {
            return "";
        }
    }

    /**
     * 사이트 화면이 열릴 때마다 맨 먼저 실행되는 짧은 스크립트(로더).
     * 틀은 assets/public/app/loader.js 에 있고, 여기서 네 자리를 채운다.
     */
    private String loaderScript() {
        String loader = readAsset(LOADER_ASSET);
        if (loader.isEmpty()) return "";
        String bundled = readAsset(BUNDLED_SCRIPT_ASSET);
        return loader
            .replace("\"__BUNDLED__\"", JSONObject.quote(bundled))
            .replace("__ORIGIN__", SITE_ORIGIN)
            .replace("__VERSION__", BuildConfig.VERSION_NAME)
            .replace("__BUILD__", String.valueOf(BuildConfig.VERSION_CODE));
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SkoposFilesPlugin.class);
        super.onCreate(savedInstanceState);

        final String script = loaderScript();
        final WebView webView = getBridge().getWebView();
        final boolean hasLoader = !script.isEmpty();

        // 화면 이동 규칙(intent:// 처리 등)
        getBridge().setWebViewClient(new SkoposWebViewClient(getBridge()));

        // 1) 문서가 시작될 때 넣는다(사이트 스크립트보다 먼저 실행된다).
        if (hasLoader && WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            try {
                WebViewCompat.addDocumentStartJavaScript(webView, script, Collections.singleton(SITE_ORIGIN));
            } catch (Exception ignored) {
                // 아래 2)가 대신한다.
            }
        }

        // 2) 화면을 다 불러온 뒤에도 한 번 더 넣는다. 이미 들어가 있으면 아무 일도 하지 않는다.
        //    (오래된 웹뷰이거나 첫 화면이 1)보다 먼저 시작된 경우를 대비)
        getBridge().addWebViewListener(
            new WebViewListener() {
                @Override
                public void onPageLoaded(WebView view) {
                    if (hasLoader) view.evaluateJavascript(script, null);
                }
            }
        );

        // 뒤로 가기: 화면(앱 전용 스크립트)에 먼저 묻고, 처리하지 않으면 이전 화면으로, 더 없으면 앱을 내린다.
        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    final WebView view = getBridge().getWebView();
                    String current = view.getUrl();
                    if (current != null && current.startsWith(ERROR_PAGE_PREFIX)) {
                        moveTaskToBack(true);
                        return;
                    }
                    view.evaluateJavascript(
                        "(function(){try{return !!(window.__skoposBack&&window.__skoposBack());}catch(e){return false;}})()",
                        (value) -> {
                            if ("true".equals(value)) return;
                            if (view.canGoBack()) {
                                view.goBack();
                            } else {
                                moveTaskToBack(true);
                            }
                        }
                    );
                }
            }
        );
    }
}
