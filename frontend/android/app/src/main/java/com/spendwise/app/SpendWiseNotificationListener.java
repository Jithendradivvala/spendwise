package com.spendwise.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import org.json.JSONObject;

public class SpendWiseNotificationListener extends NotificationListenerService {

    private static final String TAG = "SpendWiseListener";
    private static final String CHANNEL_ID = "spendwise_pending_drafts";

    private static final Set<String> PAYMENT_PACKAGES = new HashSet<>(Arrays.asList(
            "com.phonepe.app",
            "com.google.android.apps.nbu.paisa.user",
            "net.one97.paytm",
            "in.org.npci.upiapp",
            "com.dreamplug.androidapp",
            "in.amazon.mShop.android.shopping"
    ));

    private static final Pattern TRANSACTION_SIGNAL = Pattern.compile(
            ".*(debited|credited|paid|spent|received|upi|rs\\.?|inr|₹|usd|\\$|refund|reversed).*",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL
    );

    private static final Pattern SENSITIVE_AUTH = Pattern.compile(
            ".*\\b(otp|one\\s*time\\s*password|password|cvv|mpin|atm\\s*pin)\\b.*",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL
    );

    @Override
    public void onListenerConnected() {
        super.onListenerConnected();
        ensureNotificationChannel();
        Log.i(TAG, "onListenerConnected: SpendWiseNotificationListener is connected!");
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null) return;
        String pkg = sbn.getPackageName() != null ? sbn.getPackageName().toLowerCase(Locale.ROOT) : "";
        if ("com.spendwise.app".equals(pkg)) return;

        Notification notif = sbn.getNotification();
        if (notif == null || notif.extras == null) return;

        CharSequence titleCs = notif.extras.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence textCs = notif.extras.getCharSequence(Notification.EXTRA_TEXT);
        CharSequence bigTextCs = notif.extras.getCharSequence(Notification.EXTRA_BIG_TEXT);

        String title = titleCs != null ? titleCs.toString().trim() : "";
        String body = bigTextCs != null && bigTextCs.length() > 0
                ? bigTextCs.toString().trim()
                : (textCs != null ? textCs.toString().trim() : "");

        String combined = (title + " " + body).trim();
        if (combined.isEmpty() || SENSITIVE_AUTH.matcher(combined).matches()) return;

        boolean isKnownPaymentApp = PAYMENT_PACKAGES.contains(pkg)
                || pkg.contains("bank")
                || pkg.contains("upi")
                || pkg.contains("pay");

        if (!isKnownPaymentApp && !TRANSACTION_SIGNAL.matcher(combined).matches()) {
            return;
        }

        // If WebView is open, notify React immediately; otherwise post directly in background
        boolean deliveredToWebView = NotificationListenerPlugin.emitNotificationEvent(
                pkg,
                title,
                body,
                sbn.getPostTime()
        );

        if (!deliveredToWebView) {
            postDraftInBackground(pkg, title, body, sbn.getPostTime());
        }
    }

    private void postDraftInBackground(String pkg, String title, String body, long postTime) {
        SharedPreferences prefs = getSharedPreferences("SpendWisePrefs", MODE_PRIVATE);
        String token = prefs.getString("auth_token", "");
        String baseUrl = prefs.getString("api_base_url", "http://localhost:5000/api");

        if (token == null || token.isEmpty()) {
            Log.w(TAG, "No auth_token in SpendWisePrefs; cannot post background draft");
            return;
        }

        new Thread(() -> {
            try {
                URL url = new URL(baseUrl + "/transaction-drafts");
                HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("POST");
                conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                conn.setRequestProperty("Authorization", "Bearer " + token);
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(8000);
                conn.setDoOutput(true);

                JSONObject json = new JSONObject();
                String combined = (title + " - " + body).trim();
                json.put("rawMessage", combined);
                json.put("sourceApp", pkg);
                json.put("deviceId", "android-background-service");
                json.put("timestamp", Instant.ofEpochMilli(postTime).toString());

                try (OutputStream os = conn.getOutputStream()) {
                    os.write(json.toString().getBytes(StandardCharsets.UTF_8));
                }

                int code = conn.getResponseCode();
                Log.i(TAG, "Background POST /transaction-drafts status=" + code);

                if (code == 200 || code == 201) {
                    StringBuilder sb = new StringBuilder();
                    try (BufferedReader br = new BufferedReader(
                            new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = br.readLine()) != null) sb.append(line);
                    }
                    JSONObject resp = new JSONObject(sb.toString());
                    boolean isDuplicate = resp.optBoolean("duplicate", false);
                    boolean isIgnored = resp.optBoolean("ignored", false);
                    JSONObject draft = resp.optJSONObject("data") != null
                            ? resp.getJSONObject("data").optJSONObject("draft")
                            : null;

                    if (!isDuplicate && !isIgnored && draft != null) {
                        String merchant = draft.optString("title", "UPI Alert");
                        double amount = draft.optDouble("amount", 0);
                        String category = draft.optString("categoryName", "Review");
                        showNativePendingNotification(
                                "Pending Payment Draft",
                               String.format(Locale.ROOT, "%s • ₹%.2f (%s) — Tap to confirm", merchant, amount, category)
                        );
                    }
                }
                conn.disconnect();
            } catch (Exception e) {
                Log.e(TAG, "Background draft POST failed", e);
            }
        }).start();
    }

    private void ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager != null) {
                NotificationChannel channel = new NotificationChannel(
                        CHANNEL_ID,
                        "Pending Transaction Drafts",
                        NotificationManager.IMPORTANCE_HIGH
                );
                channel.setDescription("Alerts when a UPI or bank SMS is ready to review");
                manager.createNotificationChannel(channel);
            }
        }
    }

    private void showNativePendingNotification(String notifTitle, String notifBody) {
        ensureNotificationChannel();
        Intent intent = new Intent(this, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pendingIntent = PendingIntent.getActivity(
                this,
                (int) (System.currentTimeMillis() & 0x7fffffff),
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(notifTitle)
                .setContentText(notifBody)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(notifBody))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent);

        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null) {
            manager.notify((int) (System.currentTimeMillis() & 0x7fffffff), builder.build());
        }
    }
}