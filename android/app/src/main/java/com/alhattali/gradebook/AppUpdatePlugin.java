package com.alhattali.gradebook;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {
    private volatile long done = 0, total = 0;
    private volatile String state = "idle";

    private boolean canInstall() {
        return Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls();
    }

    @PluginMethod
    public void info(PluginCall call) {
        JSObject r = new JSObject();
        try {
            Context c = getContext();
            PackageInfo pi = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            r.put("versionName", pi.versionName);
        } catch (Exception e) {
            r.put("versionName", "");
        }
        r.put("canInstall", canInstall());
        call.resolve(r);
    }

    @PluginMethod
    public void progress(PluginCall call) {
        JSObject r = new JSObject();
        r.put("done", done);
        r.put("total", total);
        r.put("state", state);
        call.resolve(r);
    }

    @PluginMethod
    public void allow(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("settings");
        }
    }

    @PluginMethod
    public void install(final PluginCall call) {
        final String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) {
            call.reject("url");
            return;
        }
        if (!canInstall()) {
            call.reject("perm");
            return;
        }
        state = "download";
        done = 0;
        total = 0;
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    File dir = new File(getContext().getCacheDir(), "update");
                    if (!dir.exists()) dir.mkdirs();
                    File f = new File(dir, "gradebook.apk");
                    if (f.exists()) f.delete();
                    HttpURLConnection con = (HttpURLConnection) new URL(url).openConnection();
                    con.setInstanceFollowRedirects(true);
                    con.setConnectTimeout(20000);
                    con.setReadTimeout(30000);
                    con.setRequestProperty("User-Agent", "gradebook-app");
                    int code = con.getResponseCode();
                    if (code != 200) throw new Exception("http " + code);
                    total = con.getContentLengthLong();
                    InputStream in = con.getInputStream();
                    OutputStream out = new FileOutputStream(f);
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        done += n;
                    }
                    out.close();
                    in.close();
                    if (f.length() < 1000000) throw new Exception("small");
                    byte[] head = new byte[2];
                    FileInputStream fi = new FileInputStream(f);
                    fi.read(head);
                    fi.close();
                    if (head[0] != 'P' || head[1] != 'K') throw new Exception("bad");
                    state = "install";
                    Context c = getContext();
                    Uri uri = FileProvider.getUriForFile(c, c.getPackageName() + ".fileprovider", f);
                    Intent i = new Intent(Intent.ACTION_VIEW);
                    i.setDataAndType(uri, "application/vnd.android.package-archive");
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    c.startActivity(i);
                    state = "done";
                    call.resolve();
                } catch (Exception e) {
                    state = "error";
                    call.reject(String.valueOf(e.getMessage()));
                }
            }
        }).start();
    }
}
