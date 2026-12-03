package com.jusomjusom.app;

// 티켓 사진 속 글자를 폰 안에서 읽어요 (구글 ML Kit 한국어 글자 인식, 인터넷으로 보내지 않음).
// scripts/prepare-android.mjs가 android 폴더로 복사하고 MainActivity에 등록해요.

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Rect;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions;

@CapacitorPlugin(name = "TicketReader")
public class TicketReaderPlugin extends Plugin {
    private TextRecognizer recognizer;

    private TextRecognizer recognizer() {
        if (recognizer == null) {
            recognizer = TextRecognition.getClient(new KoreanTextRecognizerOptions.Builder().build());
        }
        return recognizer;
    }

    @PluginMethod
    public void readText(PluginCall call) {
        String b64 = call.getString("base64");
        if (b64 == null || b64.isEmpty()) {
            call.reject("사진이 없어요.");
            return;
        }
        Bitmap bmp;
        try {
            byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
            bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
        } catch (Exception e) {
            call.reject("사진을 열 수 없어요.");
            return;
        }
        if (bmp == null) {
            call.reject("사진을 열 수 없어요.");
            return;
        }
        InputImage image = InputImage.fromBitmap(bmp, 0);
        recognizer().process(image)
            .addOnSuccessListener(result -> {
                JSArray lines = new JSArray();
                for (Text.TextBlock block : result.getTextBlocks()) {
                    for (Text.Line line : block.getLines()) {
                        JSObject o = new JSObject();
                        o.put("text", line.getText());
                        Rect r = line.getBoundingBox();
                        o.put("h", r != null ? r.height() : 0);
                        lines.put(o);
                    }
                }
                JSObject ret = new JSObject();
                ret.put("text", result.getText());
                ret.put("lines", lines);
                call.resolve(ret);
            })
            .addOnFailureListener(e -> call.reject("글자를 읽지 못했어요.", e));
    }
}
