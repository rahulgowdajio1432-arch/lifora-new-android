package com.vrtechsolutions.lifora;

import android.content.Intent;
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
    private PluginCall queuedCall;

    @Override
    public void load() {
        engine = new TextToSpeech(getContext(), status -> {
            ready = status == TextToSpeech.SUCCESS;
            if (ready) {
                engine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) {}
                    @Override public void onDone(String id) {
                        paused = false;
                        JSObject data = new JSObject();
                        data.put("finished", true);
                        notifyListeners("finished", data);
                    }
                    @Override public void onError(String id) {
                        JSObject data = new JSObject();
                        data.put("error", true);
                        notifyListeners("error", data);
                    }
                });
                if (queuedCall != null) {
                    PluginCall call = queuedCall;
                    queuedCall = null;
                    speakNow(call);
                }
            }
        });
    }

    @PluginMethod
    public void checkKannadaVoice(PluginCall call) {
        if (!ready || engine == null) {
            call.reject("Text-to-speech engine is still starting. Try again.");
            return;
        }
        Locale kn = new Locale("kn", "IN");
        int availability = engine.isLanguageAvailable(kn);
        boolean voiceFound = false;
        if (engine.getVoices() != null) {
            for (android.speech.tts.Voice voice : engine.getVoices()) {
                Locale voiceLocale = voice.getLocale();
                if ("kn".equalsIgnoreCase(voiceLocale.getLanguage())) {
                    voiceFound = true;
                    break;
                }
            }
        }
        JSObject result = new JSObject();
        result.put("available", availability >= TextToSpeech.LANG_AVAILABLE && voiceFound);
        result.put("languageAvailable", availability >= TextToSpeech.LANG_AVAILABLE);
        result.put("voiceFound", voiceFound);
        call.resolve(result);
    }

    @PluginMethod
    public void openTtsSettings(PluginCall call) {
        try {
            Intent intent = new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not open Android voice installation. Open Settings > Text-to-speech manually.", error);
        }
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        if (text.trim().isEmpty()) {
            call.reject("There is no story text to read.");
            return;
        }
        activeText = text;
        if (!ready || engine == null) {
            queuedCall = call;
            return;
        }
        speakNow(call);
    }

    private void speakNow(PluginCall call) {
        String language = call.getString("language", "en-IN");
        Locale locale = language.toLowerCase(Locale.ROOT).startsWith("kn")
            ? new Locale("kn", "IN") : new Locale("en", "IN");
        int availability = engine.setLanguage(locale);
        if (availability == TextToSpeech.LANG_MISSING_DATA || availability == TextToSpeech.LANG_NOT_SUPPORTED) {
            if ("kn".equals(locale.getLanguage())) {
                call.reject("KANNADA_VOICE_MISSING: Kannada voice data is not installed on this Android device. Tap Kannada voice settings and install Kannada.");
            } else {
                call.reject("English voice data is not available. Install an English voice in Android Text-to-speech settings.");
            }
            return;
        }
        paused = false;
        int resultCode = engine.speak(activeText, TextToSpeech.QUEUE_FLUSH, null, "LIFORA_STORY_" + System.currentTimeMillis());
        if (resultCode == TextToSpeech.ERROR) {
            call.reject("Android Text-to-speech could not start playback.");
            return;
        }
        JSObject result = new JSObject();
        result.put("language", locale.toLanguageTag());
        result.put("usedFallback", false);
        call.resolve(result);
    }

    @PluginMethod
    public void pause(PluginCall call) {
        if (engine != null && engine.isSpeaking()) {
            engine.stop();
            paused = true;
        }
        call.resolve();
    }

    @PluginMethod
    public void resume(PluginCall call) {
        if (paused && !activeText.isEmpty() && engine != null) {
            paused = false;
            engine.speak(activeText, TextToSpeech.QUEUE_FLUSH, null, "LIFORA_STORY_RESUME_" + System.currentTimeMillis());
        }
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (engine != null) engine.stop();
        queuedCall = null;
        activeText = "";
        paused = false;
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
