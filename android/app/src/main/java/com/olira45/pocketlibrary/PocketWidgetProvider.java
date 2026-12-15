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
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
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

        String version = "7.0.0";
        String badge = "v7.0.0 · Offline";
        String todayLine = "Tap to open Today Agenda, Notes & Schedule";
        String nextEvent = "WEEK STRIP · TAP FOR SCHEDULE";
        int taskCount = 0;
        int bookCount = 40;
        String verseRef = "Psalm 119:105";
        String verseText = "Thy word is a lamp unto my feet, and a light unto my path.";
        String ledgerLine = "Meridian Belt: Vault · Vector Maps · CSV Ledger";
        String activeStage = "Adult";

        if (raw != null && !raw.isEmpty()) {
            try {
                JSONObject obj = new JSONObject(raw);
                String v = obj.optString("version", "");
                if (!v.isEmpty()) version = v;
                String b = obj.optString("badge", "");
                String tl = obj.optString("todayLine", obj.optString("body", ""));
                String ne = obj.optString("nextEvent", "");
                if (obj.has("taskCount")) taskCount = obj.optInt("taskCount", 0);
                if (obj.has("bookCount")) bookCount = Math.max(1, obj.optInt("bookCount", 40));
                String vr = obj.optString("verseRef", "");
                String vt = obj.optString("verseText", "");
                String ll = obj.optString("ledgerLine", "");
                String st = obj.optString("activeStage", "");

                if (!b.isEmpty()) badge = "v" + version + " · " + b;
                if (!tl.isEmpty()) todayLine = tl;
                if (!ne.isEmpty()) nextEvent = "NEXT: " + ne;
                if (!vr.isEmpty()) verseRef = vr;
                if (!vt.isEmpty()) verseText = vt;
                if (!ll.isEmpty()) ledgerLine = ll;
                if (!st.isEmpty()) activeStage = st;
            } catch (Exception ignored) {
            }
        }

        String headerSubtitle = "PocketPDA v" + version + " · " + bookCount + " Books · 7 Games · Offline";

        if (isCompact) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.pocket_widget_compact);
            views.setTextViewText(R.id.widget_title, headerSubtitle);
            views.setTextViewText(R.id.widget_badge, badge);
            views.setTextViewText(R.id.widget_body, todayLine + " · " + ledgerLine);

            views.setOnClickPendingIntent(R.id.widget_root, routePendingIntent(context, 5001, "/?tab=today"));
            views.setOnClickPendingIntent(R.id.widget_btn_wed, routePendingIntent(context, 5002, "/?action=wednesday"));
            views.setOnClickPendingIntent(R.id.widget_btn_library, routePendingIntent(context, 5003, "/library"));
            views.setOnClickPendingIntent(R.id.widget_btn_meridian, routePendingIntent(context, 5004, "/meridian/vault"));
            views.setOnClickPendingIntent(R.id.widget_btn_scan, routePendingIntent(context, 5005, "/meridian/scanner"));
            views.setOnClickPendingIntent(R.id.widget_btn_note, routePendingIntent(context, 5006, "/?action=quick-note"));
            appWidgetManager.updateAppWidget(appWidgetId, views);
            return;
        }

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.pocket_widget);
        views.setTextViewText(R.id.widget_title, headerSubtitle);
        views.setTextViewText(R.id.widget_badge, "v" + version);
        views.setTextViewText(R.id.widget_stage_chip, activeStage + " · " + taskCount + " Due");
        views.setTextViewText(R.id.widget_body, todayLine);
        views.setTextViewText(R.id.widget_ledger_line, ledgerLine);
        views.setTextViewText(R.id.widget_verse_ref, "DAILY VERSE · " + verseRef.toUpperCase(Locale.US));
        views.setTextViewText(R.id.widget_verse_text, verseText);
        views.setTextViewText(R.id.widget_next_event, nextEvent);
        views.setTextViewText(R.id.widget_btn_library, bookCount + " Books");

        // Live Offline 7-Day Sunday-Saturday Week Strip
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

        // Direct Deep-Link Routing Across Today Stripes & BlackBerry Ribbon
        views.setOnClickPendingIntent(R.id.widget_root, routePendingIntent(context, 5010, "/?tab=today"));
        views.setOnClickPendingIntent(R.id.widget_btn_meridian, routePendingIntent(context, 5011, "/meridian"));
        views.setOnClickPendingIntent(R.id.widget_btn_ask_top, routePendingIntent(context, 5012, "/?action=wednesday"));
        views.setOnClickPendingIntent(R.id.widget_today_stripe, routePendingIntent(context, 5013, "/?tab=today"));
        views.setOnClickPendingIntent(R.id.widget_ledger_line, routePendingIntent(context, 5014, "/meridian/ledger"));
        views.setOnClickPendingIntent(R.id.widget_stage_chip, routePendingIntent(context, 5015, "/?action=kid-mode"));
        views.setOnClickPendingIntent(R.id.widget_btn_bible, routePendingIntent(context, 5016, "/?action=bible"));
        views.setOnClickPendingIntent(R.id.widget_btn_stillness, routePendingIntent(context, 5017, "/?action=stillness"));
        views.setOnClickPendingIntent(R.id.widget_cal_card, routePendingIntent(context, 5018, "/?action=tasks"));

        // Bottom 2x5 BlackBerry Quick-Launch Ribbon
        views.setOnClickPendingIntent(R.id.widget_btn_today, routePendingIntent(context, 5020, "/?tab=today"));
        views.setOnClickPendingIntent(R.id.widget_btn_library, routePendingIntent(context, 5021, "/library"));
        views.setOnClickPendingIntent(R.id.widget_btn_wed, routePendingIntent(context, 5022, "/?action=wednesday"));
        views.setOnClickPendingIntent(R.id.widget_btn_scan, routePendingIntent(context, 5023, "/meridian/scanner"));
        views.setOnClickPendingIntent(R.id.widget_btn_note, routePendingIntent(context, 5024, "/?action=quick-note"));
        views.setOnClickPendingIntent(R.id.widget_btn_vault, routePendingIntent(context, 5025, "/meridian/vault"));
        views.setOnClickPendingIntent(R.id.widget_btn_ledger, routePendingIntent(context, 5026, "/meridian/ledger"));
        views.setOnClickPendingIntent(R.id.widget_btn_maps, routePendingIntent(context, 5027, "/meridian/maps"));
        views.setOnClickPendingIntent(R.id.widget_btn_parlor, routePendingIntent(context, 5028, "/?action=parlor-arcade"));
        views.setOnClickPendingIntent(R.id.widget_btn_kidmode, routePendingIntent(context, 5029, "/?action=kid-mode"));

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
