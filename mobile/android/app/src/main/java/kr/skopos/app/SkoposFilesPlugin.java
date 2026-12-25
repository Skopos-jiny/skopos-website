package kr.skopos.app;

import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * 결과지 PDF 같은 파일을 휴대폰의 '다운로드' 폴더에 넣고, 넣은 파일을 여는 기능.
 *
 * 화면(웹)에서 만든 파일은 먼저 앱의 임시 폴더에 쓰고(Filesystem 플러그인), 여기서 다운로드 폴더로 옮긴다.
 * 안드로이드 10 이상에서는 저장 권한 없이 된다. 그보다 낮은 버전에서는 saved=false 를 돌려주고,
 * 화면 쪽에서 공유 화면으로 대신 처리한다.
 */
@CapacitorPlugin(name = "SkoposFiles")
public class SkoposFilesPlugin extends Plugin {

    /** 임시 폴더 안의 파일만 다룬다(다른 위치의 파일을 밖으로 내보내지 못하게). */
    private File resolveCacheFile(String uriOrPath) throws IOException {
        if (uriOrPath == null || uriOrPath.isEmpty()) throw new IOException("path is empty");
        String path = uriOrPath.startsWith("file:") ? Uri.parse(uriOrPath).getPath() : uriOrPath;
        if (path == null) throw new IOException("path is invalid");
        File file = new File(path).getCanonicalFile();
        File cacheDir = getContext().getCacheDir().getCanonicalFile();
        String base = cacheDir.getPath() + File.separator;
        if (!file.getPath().startsWith(base)) throw new IOException("file is outside the cache folder");
        if (!file.isFile()) throw new IOException("file not found");
        return file;
    }

    private static String cleanName(String name) {
        String n = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        if (n.isEmpty()) n = "skopos-file";
        if (n.length() > 120) n = n.substring(n.length() - 120);
        return n;
    }

    @PluginMethod
    public void saveToDownloads(PluginCall call) {
        final String source = call.getString("path");
        final String name = cleanName(call.getString("name"));
        final String mimeType = call.getString("mimeType", "application/octet-stream");

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            JSObject ret = new JSObject();
            ret.put("saved", false);
            ret.put("reason", "unsupported");
            call.resolve(ret);
            return;
        }

        getBridge().execute(() -> {
            ContentResolver resolver = getContext().getContentResolver();
            Uri target = null;
            try {
                File file = resolveCacheFile(source);
                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
                values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                values.put(MediaStore.MediaColumns.IS_PENDING, 1);
                target = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (target == null) throw new IOException("could not create the download entry");

                try (InputStream in = new FileInputStream(file); OutputStream out = resolver.openOutputStream(target)) {
                    if (out == null) throw new IOException("could not open the download entry");
                    byte[] buffer = new byte[64 * 1024];
                    int read;
                    while ((read = in.read(buffer)) != -1) out.write(buffer, 0, read);
                    out.flush();
                }

                ContentValues done = new ContentValues();
                done.put(MediaStore.MediaColumns.IS_PENDING, 0);
                resolver.update(target, done, null, null);

                JSObject ret = new JSObject();
                ret.put("saved", true);
                ret.put("uri", target.toString());
                ret.put("name", name);
                call.resolve(ret);
            } catch (Exception e) {
                if (target != null) {
                    try {
                        resolver.delete(target, null, null);
                    } catch (Exception ignored) {
                        // 정리 실패는 무시한다.
                    }
                }
                call.reject("저장하지 못했습니다: " + e.getMessage(), "SAVE_FAILED");
            }
        });
    }

    @PluginMethod
    public void openFile(PluginCall call) {
        String uriString = call.getString("uri");
        String mimeType = call.getString("mimeType", "*/*");
        if (uriString == null || !uriString.startsWith("content://media/")) {
            call.reject("열 수 없는 주소입니다.", "BAD_URI");
            return;
        }
        try {
            Intent view = new Intent(Intent.ACTION_VIEW);
            view.setDataAndType(Uri.parse(uriString), mimeType);
            view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent chooser = Intent.createChooser(view, null);
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("이 파일을 열 수 있는 앱이 없습니다.", "NO_VIEWER");
        }
    }
}
