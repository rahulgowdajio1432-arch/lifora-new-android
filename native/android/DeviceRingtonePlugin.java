package com.vrtechsolutions.lifora;

import android.content.Intent;
import android.content.SharedPreferences;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;

import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DeviceRingtone")
public class DeviceRingtonePlugin extends Plugin {
    private static final String PREFS = "lifora_device_ringtone";
    private static final String KEY_URI = "selected_uri";
    private Ringtone playingRingtone;

    @PluginMethod
    public void pick(PluginCall call) {
        Intent intent = new Intent(RingtoneManager.ACTION_RINGTONE_PICKER);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALL);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "Choose LIFORA reminder sound");
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false);
        intent.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true);
        String saved = getPrefs().getString(KEY_URI, null);
        if (saved != null) {
            intent.putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, Uri.parse(saved));
        }
        startActivityForResult(call, intent, "handleRingtoneResult");
    }

    @ActivityCallback
    private void handleRingtoneResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != android.app.Activity.RESULT_OK || result.getData() == null) {
            call.reject("Ringtone selection cancelled");
            return;
        }
        Uri uri;
        if (Build.VERSION.SDK_INT >= 33) {
            uri = result.getData().getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI, Uri.class);
        } else {
            uri = (Uri) result.getData().getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI);
        }
        if (uri == null) {
            call.reject("No ringtone was selected");
            return;
        }
        getPrefs().edit().putString(KEY_URI, uri.toString()).apply();
        Ringtone ringtone = RingtoneManager.getRingtone(getContext(), uri);
        JSObject ret = new JSObject();
        ret.put("uri", uri.toString());
        ret.put("title", ringtone != null ? ringtone.getTitle(getContext()) : "Selected device sound");
        call.resolve(ret);
    }

    @PluginMethod
    public void getSelected(PluginCall call) {
        String value = getPrefs().getString(KEY_URI, null);
        JSObject ret = new JSObject();
        ret.put("uri", value);
        if (value != null) {
            Ringtone ringtone = RingtoneManager.getRingtone(getContext(), Uri.parse(value));
            ret.put("title", ringtone != null ? ringtone.getTitle(getContext()) : "Selected device sound");
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void play(PluginCall call) {
        String value = call.getString("uri");
        if (value == null || value.isEmpty()) value = getPrefs().getString(KEY_URI, null);
        if (value == null) {
            call.reject("Choose a device ringtone first");
            return;
        }
        try {
            if (playingRingtone != null && playingRingtone.isPlaying()) playingRingtone.stop();
            playingRingtone = RingtoneManager.getRingtone(getContext(), Uri.parse(value));
            if (playingRingtone == null) {
                call.reject("This sound cannot be played");
                return;
            }
            playingRingtone.play();
            JSObject ret = new JSObject();
            ret.put("playing", true);
            call.resolve(ret);
        } catch (Exception ex) {
            call.reject("Could not play selected ringtone", ex);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (playingRingtone != null && playingRingtone.isPlaying()) playingRingtone.stop();
        call.resolve();
    }

    private SharedPreferences getPrefs() {
        return getContext().getSharedPreferences(PREFS, android.content.Context.MODE_PRIVATE);
    }
}
