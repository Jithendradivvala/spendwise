package com.spendwise.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.provider.Settings;
import android.util.Log;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;

@CapacitorPlugin(name = "NotificationListener")
public class NotificationListenerPlugin extends Plugin {

    private static final String TAG = "SpendWiseListener";
    private static NotificationListenerPlugin activeInstance;
    private static final List<JSObject> pendingEvents = new ArrayList<>();

    @Override
    public void load() {
        activeInstance = this;
        Log.i(TAG, "NotificationListenerPlugin loaded; flushing " + pendingEvents.size() + " buffered events");
        synchronized (pendingEvents) {
            for (JSObject item : pendingEvents) {
                notifyListeners("transactionNotificationReceived", item);
            }
            pendingEvents.clear();
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (activeInstance == this) {
            activeInstance = null;
        }
    }

    public static boolean emitNotificationEvent(String packageName, String title, String text, long postTime) {
        JSObject payload = new JSObject();
        payload.put("sourceApp", packageName);
        payload.put("title", title);
        payload.put("rawMessage", text);
        payload.put("timestamp", postTime);

        if (activeInstance == null) {
            synchronized (pendingEvents) {
                pendingEvents.add(payload);
            }
            return false;
        }

        Log.i(TAG, "notifyListeners(transactionNotificationReceived) called");
        activeInstance.notifyListeners("transactionNotificationReceived", payload);
        return true;
    }

    @PluginMethod
    public void isPermissionGranted(PluginCall call) {
        Context context = getContext();
        String enabledListeners = Settings.Secure.getString(
                context.getContentResolver(),
                "enabled_notification_listeners"
        );
        ComponentName componentName = new ComponentName(context, SpendWiseNotificationListener.class);
        String flatName = componentName.flattenToString();
        boolean granted = enabledListeners != null && enabledListeners.contains(flatName);

        JSObject ret = new JSObject();
        ret.put("granted", granted);
        ret.put("platform", "android");
        call.resolve(ret);
    }

    @PluginMethod
    public void saveAuthToken(PluginCall call) {
        String token = call.getString("token", "");
        String apiBaseUrl = call.getString("apiBaseUrl", "http://localhost:5000/api");
        getContext()
                .getSharedPreferences("SpendWisePrefs", Context.MODE_PRIVATE)
                .edit()
                .putString("auth_token", token != null ? token : "")
                .putString("api_base_url", apiBaseUrl != null ? apiBaseUrl : "http://localhost:5000/api")
                .apply();
        JSObject ret = new JSObject();
        ret.put("saved", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Unable to open notification settings", e);
        }
    }
}