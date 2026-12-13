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
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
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
        String status = "“Ask, seek, knock — and the door will be opened to you.” · Matthew 7:7";
        if (raw != null && !raw.isEmpty()) {
            try {
                JSONObject obj = new JSONObject(raw);
                String m = obj.optString("body", "");
                if (!m.isEmpty()) {
                    status = m.replace("6 Games", "25 Games") + " · Matt 7:7";
                }
            } catch (Exception ignored) {
            }
        }

        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.wednesday_widget);
        v.setTextViewText(R.id.wed_widget_sub, "86 Books · 25 Games · 21 Rooms Ready");
        v.setTextViewText(R.id.wed_widget_status, status);
        v.setOnClickPendingIntent(R.id.wed_widget_root, openRoute(ctx, 5101, "/?action=wednesday"));
        v.setOnClickPendingIntent(R.id.wed_btn_talk, openRoute(ctx, 5102, "/?action=wednesday"));
        v.setOnClickPendingIntent(R.id.wed_btn_bible, openRoute(ctx, 5103, "/?action=bible"));
        v.setOnClickPendingIntent(R.id.wed_btn_note, openRoute(ctx, 5104, "/?action=quick-note"));
        v.setOnClickPendingIntent(R.id.wed_btn_car, openRoute(ctx, 5105, "/?action=car-desk"));
        mgr.updateAppWidget(id, v);
    }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) {
            updateOne(ctx, mgr, id);
        }
    }
}
