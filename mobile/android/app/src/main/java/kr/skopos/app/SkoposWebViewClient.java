package kr.skopos.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import java.net.URISyntaxException;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * 화면 이동 규칙.
 *
 * Capacitor 기본 규칙(skopos.kr 과 허용 목록의 주소는 앱 안에서, 그 밖은 바깥 브라우저로)에 두 가지를 더한다.
 * 1) intent:// 주소: 카카오톡 같은 다른 앱을 부르는 주소. 기본 규칙으로는 열리지 않아 직접 처리한다.
 * 2) 로그인과 상관없는 카카오 주소(채널 등): 허용 목록의 *.kakao.com 에 걸리지만 앱 밖에서 여는 편이 맞다.
 */
public class SkoposWebViewClient extends BridgeWebViewClient {

    private static final Set<String> ALWAYS_EXTERNAL_HOSTS = new HashSet<>(
        Arrays.asList("pf.kakao.com", "open.kakao.com", "map.kakao.com", "place.map.kakao.com", "story.kakao.com", "www.kakao.com")
    );

    private final Bridge bridge;

    public SkoposWebViewClient(Bridge bridge) {
        super(bridge);
        this.bridge = bridge;
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        Uri url = request.getUrl();
        String scheme = url.getScheme() == null ? "" : url.getScheme().toLowerCase(Locale.ROOT);

        if ("intent".equals(scheme)) {
            openIntentUrl(view, url.toString());
            return true;
        }

        if ("http".equals(scheme) || "https".equals(scheme)) {
            String host = url.getHost() == null ? "" : url.getHost().toLowerCase(Locale.ROOT);
            if (ALWAYS_EXTERNAL_HOSTS.contains(host)) {
                openExternal(url);
                return true;
            }
        }

        return super.shouldOverrideUrlLoading(view, request);
    }

    private void openExternal(Uri url) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, url);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            bridge.getContext().startActivity(intent);
        } catch (ActivityNotFoundException ignored) {
            // 열 수 있는 앱이 없으면 아무 일도 하지 않는다.
        }
    }

    /**
     * intent:// 주소 처리. 웹 화면이 보낸 주소이므로 화면에 보이는 활동만 열 수 있게 좁힌다.
     */
    private void openIntentUrl(WebView view, String raw) {
        Intent intent;
        try {
            intent = Intent.parseUri(raw, Intent.URI_INTENT_SCHEME);
        } catch (URISyntaxException e) {
            return;
        }
        intent.addCategory(Intent.CATEGORY_BROWSABLE);
        intent.setComponent(null);
        intent.setSelector(null);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

        try {
            bridge.getContext().startActivity(intent);
            return;
        } catch (ActivityNotFoundException | SecurityException ignored) {
            // 아래 대체 경로로 간다.
        }

        // 1) 주소에 담긴 대체 웹 주소
        String fallback = intent.getStringExtra("browser_fallback_url");
        if (fallback != null && (fallback.startsWith("https://") || fallback.startsWith("http://"))) {
            Uri fallbackUri = Uri.parse(fallback);
            if (!bridge.launchIntent(fallbackUri)) {
                view.loadUrl(fallback);
            }
            return;
        }

        // 2) 앱이 설치되어 있지 않으면 스토어의 그 앱 화면
        String pkg = intent.getPackage();
        if (pkg != null && pkg.matches("[A-Za-z0-9_.]+")) {
            try {
                Intent market = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg));
                market.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                bridge.getContext().startActivity(market);
            } catch (ActivityNotFoundException ignored) {
                // 스토어 앱도 없으면 아무 일도 하지 않는다.
            }
        }
    }
}
