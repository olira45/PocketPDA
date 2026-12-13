package com.olira45.pocketlibrary;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Bundle;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Locale;

public class PocketWidgetProvider extends AppWidgetProvider {
    public static final String WIDGET_PREFS = "pocket_pda_widget_v1";
    public static final String WIDGET_JSON_KEY = "widget_json";

    private static final int[] CAL_CELL_IDS = new int[]{
            R.id.cal_cell_1, R.id.cal_cell_2, R.id.cal_cell_3, R.id.cal_cell_4,
            R.id.cal_cell_5, R.id.cal_cell_6, R.id.cal_cell_7
    };
    private static final int[] CAL_NUM_IDS = new int[]{
            R.id.cal_num_1, R.id.cal_num_2, R.id.cal_num_3, R.id.cal_num_4,
            R.id.cal_num_5, R.id.cal_num_6, R.id.cal_num_7
    };

    public static void saveWidgetDataAndRefresh(Context context, String jsonPayload) {
        if (context == null || jsonPayload == null) return;
        SharedPreferences prefs = context.getSharedPreferences(WIDGET_PREFS, Context.MODE_PRIVATE);
        prefs.edit().putString(WIDGET_JSON_KEY, jsonPayload).apply();

        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        if (mgr != null) {
            ComponentName cn = new ComponentName(context, PocketWidgetProvider.class);
            int[] ids = mgr.getAppWidgetIds(cn);
            if (ids != null && ids.length > 0) {
                for (int id : ids) {
                    updateAppWidget(context, mgr, id);
                }
            }
        }
        WednesdayWidgetProvider.refreshAll(context);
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
        Bundle opts = appWidgetManager.getAppWidgetOptions(appWidgetId);
        int minHeight = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 260) : 260;
        boolean isCompact = (minHeight > 0 && minHeight < 210);

        SharedPreferences prefs = context.getSharedPreferences(WIDGET_PREFS, Context.MODE_PRIVATE);
        String raw = prefs.getString(WIDGET_JSON_KEY, "");
        String title = "86 Books · 25 Games · 21 Rooms · Offline HUD";
        String badge = "v6.1.4 · 64-Bit";
        String body = "Focus: Worship, Study & Organization Ready · Tap for Schedule & Tasks";

        if (raw != null && !raw.isEmpty()) {
            try {
                JSONObject obj = new JSONObject(raw);
                String b = obj.optString("badge", "");
                String m = obj.optString("body", "");
                if (!b.isEmpty()) badge = b.replace("6.1.3", "6.1.4");
                if (!m.isEmpty()) body = m.replace("6 Games", "25 Games");
            } catch (Exception ignored) {
            }
        }

        if (isCompact) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.pocket_widget_compact);
            views.setTextViewText(R.id.widget_title, "✦ Pocket PDA · 86 Books · 25 Games");
            views.setTextViewText(R.id.widget_badge, badge);
            views.setTextViewText(R.id.widget_body, body);

            views.setOnClickPendingIntent(R.id.widget_root, routePendingIntent(context, 5001, "/?tab=today"));
            views.setOnClickPendingIntent(R.id.widget_btn_scan, routePendingIntent(context, 5002, "/?action=scan-note"));
            views.setOnClickPendingIntent(R.id.widget_btn_note, routePendingIntent(context, 5003, "/?action=quick-note"));
            views.setOnClickPendingIntent(R.id.widget_btn_wed, routePendingIntent(context, 5004, "/?action=wednesday"));
            views.setOnClickPendingIntent(R.id.widget_btn_bible, routePendingIntent(context, 5005, "/?action=bible"));
            appWidgetManager.updateAppWidget(appWidgetId, views);
            return;
        }

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.pocket_widget);
        views.setTextViewText(R.id.widget_title, title);
        views.setTextViewText(R.id.widget_badge, badge);
        views.setTextViewText(R.id.widget_body, body);

        // Live Offline 7-Day Week Calendar Calculation
        Calendar now = Calendar.getInstance();
        String monthLabel = new SimpleDateFormat("MMMM yyyy", Locale.US).format(now.getTime()).toUpperCase(Locale.US);
        views.setTextViewText(R.id.widget_cal_month, monthLabel);

        int todayDow = now.get(Calendar.DAY_OF_WEEK); // 1 = Sun .. 7 = Sat
        Calendar cursor = (Calendar) now.clone();
        cursor.add(Calendar.DAY_OF_MONTH, -(todayDow - Calendar.SUNDAY));
        for (int idx = 0; idx < 7; idx++) {
            int dayNum = cursor.get(Calendar.DAY_OF_MONTH);
            boolean isToday = (idx + 1) == todayDow;
            views.setTextViewText(CAL_NUM_IDS[idx], String.valueOf(dayNum));
            views.setInt(
                    CAL_CELL_IDS[idx],
                    "setBackgroundResource",
                    isToday ? R.drawable.widget_cal_day_active : R.drawable.widget_cal_day_idle
            );
            views.setTextColor(CAL_NUM_IDS[idx], isToday ? Color.parseColor("#FFFBEB") : Color.parseColor("#94A3B8"));
            cursor.add(Calendar.DAY_OF_MONTH, 1);
        }

        // Direct 0ms Room Doors
        views.setOnClickPendingIntent(R.id.widget_root, routePendingIntent(context, 5010, "/?tab=today"));
        views.setOnClickPendingIntent(R.id.widget_btn_ask_top, routePendingIntent(context, 5011, "/?action=wednesday"));
        views.setOnClickPendingIntent(R.id.widget_btn_bible, routePendingIntent(context, 5012, "/?action=bible"));
        views.setOnClickPendingIntent(R.id.widget_btn_stillness, routePendingIntent(context, 5013, "/?action=stillness"));
        views.setOnClickPendingIntent(R.id.widget_cal_card, routePendingIntent(context, 5014, "/?action=tasks"));
        views.setOnClickPendingIntent(R.id.widget_btn_wed, routePendingIntent(context, 5015, "/?action=wednesday"));
        views.setOnClickPendingIntent(R.id.widget_btn_car, routePendingIntent(context, 5016, "/?action=car-desk"));
        views.setOnClickPendingIntent(R.id.widget_btn_parlor, routePendingIntent(context, 5017, "/?action=parlor-arcade"));
        views.setOnClickPendingIntent(R.id.widget_btn_library, routePendingIntent(context, 5018, "/library"));
        views.setOnClickPendingIntent(R.id.widget_btn_scan, routePendingIntent(context, 5019, "/?action=scan-note"));
        views.setOnClickPendingIntent(R.id.widget_btn_note, routePendingIntent(context, 5020, "/?action=quick-note"));

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager appWidgetManager, int appWidgetId, Bundle newOptions) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions);
        updateAppWidget(context, appWidgetManager, appWidgetId);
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
