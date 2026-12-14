package com.olira45.pocketlibrary;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

import org.json.JSONObject;

public class WednesdayWidgetProvider extends AppWidgetProvider {
    private static PendingIntent openRoute(Context ctx, int code, String route) {
        Intent i = new Intent(ctx, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        i.putExtra("open_route", route);
        return PendingIntent.getActivity(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    public static void refreshAll(Context ctx) {
        if (ctx == null) return;
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        if (mgr == null) return;
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, WednesdayWidgetProvider.class));
        if (ids != null && ids.length > 0) {
            for (int id : ids) {
                updateOne(ctx, mgr, id);
            }
        }
    }

    static void updateOne(Context ctx, AppWidgetManager mgr, int id) {
        SharedPreferences prefs = ctx.getSharedPreferences(PocketWidgetProvider.WIDGET_PREFS, Context.MODE_PRIVATE);
        String raw = prefs.getString(PocketWidgetProvider.WIDGET_JSON_KEY, "");
        String version = "6.3.0";
        int bookCount = 40;
        int taskCount = 0;
        String activeStage = "Offline";
        String status = "Local Reference Index Ready · Search 40 Books, Notes & Scripture";

        if (raw != null && !raw.isEmpty()) {
            try {
                JSONObject obj = new JSONObject(raw);
                String v = obj.optString("version", "");
                if (!v.isEmpty()) version = v;
                if (obj.has("bookCount")) bookCount = Math.max(1, obj.optInt("bookCount", 40));
                if (obj.has("taskCount")) taskCount = obj.optInt("taskCount", 0);
                String st = obj.optString("activeStage", "");
                if (!st.isEmpty()) activeStage = st;
                String tl = obj.optString("todayLine", obj.optString("body", ""));
                String vr = obj.optString("verseRef", "");
                if (!tl.isEmpty() && !vr.isEmpty()) {
                    status = tl + " · " + vr;
                } else if (!tl.isEmpty()) {
                    status = tl;
                }
            } catch (Exception ignored) {
            }
        }

        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.wednesday_widget);
        v.setTextViewText(R.id.wed_widget_title, "W.E.D.N.E.S.D.A.Y. · v" + version);
        v.setTextViewText(
                R.id.wed_widget_sub,
                bookCount + " Books · 6 Games · " + taskCount + " Due · Deterministic PDA"
        );
        v.setTextViewText(R.id.wed_widget_badge, "v" + version + " · " + activeStage);
        v.setTextViewText(R.id.wed_widget_status, status);
        v.setTextViewText(R.id.wed_btn_library, bookCount + " Books");

        v.setOnClickPendingIntent(R.id.wed_widget_root, openRoute(ctx, 5101, "/?action=wednesday"));
        v.setOnClickPendingIntent(R.id.wed_btn_talk, openRoute(ctx, 5102, "/?action=wednesday"));
        v.setOnClickPendingIntent(R.id.wed_btn_library, openRoute(ctx, 5103, "/library"));
        v.setOnClickPendingIntent(R.id.wed_btn_bible, openRoute(ctx, 5104, "/?action=bible"));
        v.setOnClickPendingIntent(R.id.wed_btn_note, openRoute(ctx, 5105, "/?action=quick-note"));
        v.setOnClickPendingIntent(R.id.wed_btn_meridian, openRoute(ctx, 5106, "/meridian/vault"));
        mgr.updateAppWidget(id, v);
    }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) {
            updateOne(ctx, mgr, id);
        }
    }
}
