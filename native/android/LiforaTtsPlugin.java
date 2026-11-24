package com.vrtechsolutions.lifora;

import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.util.Locale;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "LiforaTts")
public class LiforaTtsPlugin extends Plugin {
    private TextToSpeech engine;
    private boolean ready = false;
    private boolean paused = false;
    private String activeText = "";
    private String activeLanguage = "en-IN";
    private String queuedText = "";
    private String queuedFallback = "";
    private String queuedLanguage = "en-IN";
    private PluginCall queuedCall;
    private int activeStart = 0;
    private int lastPosition = 0;
    private int pausedAt = 0;

    @Override
    public void load() {
        engine = new TextToSpeech(getContext(), status -> {
            ready = status == TextToSpeech.SUCCESS;
            if (ready) {
                engine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) {}
                    @Override public void onDone(String id) {
                        paused = false;
                        lastPosition = 0;
                        pausedAt = 0;
                        JSObject data = new JSObject();
                        data.put("finished", true);
                        notifyListeners("finished", data);
                    }
                    @Override public void onError(String id) {
                        JSObject data = new JSObject();
                        data.put("error", true);
                        notifyListeners("error", data);
                    }
                    @Override public void onRangeStart(String id, int start, int end, int frame) {
                        lastPosition = Math.min(activeText.length(), activeStart + end);
                    }
                });
                if (queuedCall != null) {
                    PluginCall call = queuedCall;
                    queuedCall = null;
                    startQueuedSpeech(call);
                }
            }
        });
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        String language = call.getString("language", "en-IN");
        String fallback = call.getString("fallbackText", text);
        if (text.trim().isEmpty()) {
            call.reject("There is no story text to read.");
            return;
        }
        queuedText = text;
        queuedLanguage = language;
        queuedFallback = fallback;
        if (!ready || engine == null) {
            queuedCall = call;
            return;
        }
        startQueuedSpeech(call);
    }

    private void startQueuedSpeech(PluginCall call) {
        String text = queuedText;
        String language = queuedLanguage;
        Locale locale = Locale.forLanguageTag(language);
        int availability = engine.setLanguage(locale);
        boolean usedFallback = false;
        if (availability == TextToSpeech.LANG_MISSING_DATA || availability == TextToSpeech.LANG_NOT_SUPPORTED) {
            text = queuedFallback;
            locale = Locale.forLanguageTag("en-IN");
            availability = engine.setLanguage(locale);
            usedFallback = true;
        }
        if (availability == TextToSpeech.LANG_MISSING_DATA || availability == TextToSpeech.LANG_NOT_SUPPORTED) {
            call.reject("Install a voice in Android Text-to-speech settings, then try again.");
            return;
        }
        activeText = text;
        activeLanguage = locale.toLanguageTag();
        paused = false;
        pausedAt = 0;
        lastPosition = 0;
        speakFrom(0);
        JSObject result = new JSObject();
        result.put("language", activeLanguage);
        result.put("usedFallback", usedFallback);
        call.resolve(result);
    }

    private void speakFrom(int position) {
        if (engine == null || !ready || activeText.isEmpty()) return;
        activeStart = Math.max(0, Math.min(position, activeText.length()));
        String remaining = activeText.substring(activeStart);
        if (remaining.trim().isEmpty()) return;
        engine.speak(remaining, TextToSpeech.QUEUE_FLUSH, null, "LIFORA_STORY_" + System.currentTimeMillis());
    }

    @PluginMethod
    public void pause(PluginCall call) {
        if (engine != null && engine.isSpeaking()) {
            pausedAt = Math.max(lastPosition, activeStart);
            engine.stop();
            paused = true;
        }
        call.resolve();
    }

    @PluginMethod
    public void resume(PluginCall call) {
        if (paused && !activeText.isEmpty()) {
            paused = false;
            speakFrom(pausedAt);
        }
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (engine != null) engine.stop();
        queuedCall = null;
        queuedText = "";
        activeText = "";
        paused = false;
        pausedAt = 0;
        lastPosition = 0;
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (engine != null) {
            engine.stop();
            engine.shutdown();
            engine = null;
        }
        super.handleOnDestroy();
    }
}
