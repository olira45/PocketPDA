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

public class PocketWidgetProvider extends AppWidgetProvider {
    private static final String WIDGET_PREFS = "pocket_pda_widget_v1";
    private static final String WIDGET_JSON_KEY = "widget_json";

    public static void saveWidgetDataAndRefresh(Context context, String jsonPayload) {
        if (context == null || jsonPayload == null) return;
        SharedPreferences prefs = context.getSharedPreferences(WIDGET_PREFS, Context.MODE_PRIVATE);
        prefs.edit().putString(WIDGET_JSON_KEY, jsonPayload).apply();

        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        if (mgr == null) return;
        ComponentName cn = new ComponentName(context, PocketWidgetProvider.class);
        int[] ids = mgr.getAppWidgetIds(cn);
        if (ids != null && ids.length > 0) {
            for (int id : ids) {
                updateAppWidget(context, mgr, id);
            }
            Intent broadcast = new Intent(context, PocketWidgetProvider.class);
            broadcast.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
            broadcast.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
            context.sendBroadcast(broadcast);
        }
    }

    private static PendingIntent routePendingIntent(Context context, int requestCode, String openRoute) {
        Intent i = new Intent(context, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        i.putExtra("open_route", openRoute);
        return PendingIntent.getActivity(
                context,
                requestCode,
                i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(WIDGET_PREFS, Context.MODE_PRIVATE);
        String raw = prefs.getString(WIDGET_JSON_KEY, "");
        String title = "Pocket PDA · 64-Bit";
        String badge = "v6.1.1 · 64-Bit";
        String body = "86 Books · 6 Games · 0ms Offline Vault Ready";

        if (raw != null && !raw.isEmpty()) {
            try {
                JSONObject obj = new JSONObject(raw);
                String t = obj.optString("title", "");
                String b = obj.optString("badge", "");
                String m = obj.optString("body", "");
                if (!t.isEmpty()) title = t;
                if (!b.isEmpty()) badge = b;
                if (!m.isEmpty()) body = m;
            } catch (Exception ignored) {}
        }

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.pocket_widget);
        views.setTextViewText(R.id.widget_title, title);
        views.setTextViewText(R.id.widget_badge, badge);
        views.setTextViewText(R.id.widget_body, body);

        views.setOnClickPendingIntent(R.id.widget_root, routePendingIntent(context, 5001, "/?tab=today"));
        views.setOnClickPendingIntent(R.id.widget_btn_scan, routePendingIntent(context, 5002, "/?action=scan-note"));
        views.setOnClickPendingIntent(R.id.widget_btn_note, routePendingIntent(context, 5003, "/?action=quick-note"));
        views.setOnClickPendingIntent(R.id.widget_btn_wed, routePendingIntent(context, 5004, "/?action=wednesday"));
        views.setOnClickPendingIntent(R.id.widget_btn_bible, routePendingIntent(context, 5005, "/?action=bible"));

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    @Override
    public void onEnabled(Context context) {
        super.onEnabled(context);
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        if (mgr != null) {
            int[] ids = mgr.getAppWidgetIds(new ComponentName(context, PocketWidgetProvider.class));
            if (ids != null) onUpdate(context, mgr, ids);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }
}
