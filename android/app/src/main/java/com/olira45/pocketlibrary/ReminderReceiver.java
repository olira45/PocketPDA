package com.olira45.pocketlibrary;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

public class ReminderReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "pocket_pda_alerts";
    public static final String CHANNEL_NAME = "Pocket PDA Reminders & Prayer Times";
    public static final String LOCK_BAR_CHANNEL_ID = "pocket_pda_utility_bar";
    public static final String LOCK_BAR_CHANNEL_NAME = "PocketPDA Lock-Screen Utility Bar";
    public static final int LOCK_BAR_NOTIFICATION_ID = 77001;
    private static final String WIDGET_PREFS = "pocket_pda_widget_v1";
    private static final String WIDGET_JSON_KEY = "widget_json";
    private static final String LOCK_BAR_ENABLED_KEY = "lock_bar_enabled";
    private static final String PREFS_NAME = "pocket_pda_reminder_state";
    private static final String ALARMS_PREFS_KEY = "native_alarms_json_v1";
    private static final long OVERDUE_BOOT_GRACE_MS = 15L * 60L * 1000L;
    private static final long ONE_DAY_MS = 24L * 60L * 60L * 1000L;
    private static final long ONE_WEEK_MS = 7L * ONE_DAY_MS;

    /**
     * Partition deterministic integer requestCode ranges so alarms never collide:
     * - 1000..1099: Daily Solar / Prayer Alerts (1000 + slotIndex)
     * - 2000..999999: Deterministic positive 31-bit hash of the reminder/event's stable string id
     */
    public static int computeRequestCode(String id) {
        if (id == null || id.isEmpty()) return 2000;
        if ("prayer-fajr".equals(id)) return 1000;
        if ("prayer-dhuhr".equals(id)) return 1001;
        if ("prayer-asr".equals(id)) return 1002;
        if ("prayer-maghrib".equals(id)) return 1003;
        if ("prayer-isha".equals(id)) return 1004;
        if (id.startsWith("prayer-")) {
            int h = 0;
            for (int i = 0; i < id.length(); i++) {
                h = (h * 31 + id.charAt(i)) & 0x7fffffff;
            }
            return 1000 + (h % 100);
        }
        int hash = 216613626;
        for (int i = 0; i < id.length(); i++) {
            hash ^= id.charAt(i);
            hash *= 16777619;
        }
        int positive = hash & 0x7fffffff;
        return 2000 + (positive % 998000);
    }

    public static void ensureNotificationChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel existing = nm.getNotificationChannel(CHANNEL_ID);
        if (existing != null && existing.getImportance() >= NotificationManager.IMPORTANCE_HIGH) {
            return;
        }
        NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                CHANNEL_NAME,
                NotificationManager.IMPORTANCE_HIGH
        );
        ch.setDescription("Locked-screen tray alerts for Pocket PDA reminders, events, and prayer windows");
        ch.enableVibration(true);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);

        NotificationChannel barExisting = nm.getNotificationChannel(LOCK_BAR_CHANNEL_ID);
        if (barExisting == null) {
            NotificationChannel barCh = new NotificationChannel(
                    LOCK_BAR_CHANNEL_ID,
                    LOCK_BAR_CHANNEL_NAME,
                    NotificationManager.IMPORTANCE_LOW
            );
            barCh.setDescription("Persistent low-noise quick-launch utility bar on lock screen and shade");
            barCh.setShowBadge(false);
            barCh.enableVibration(false);
            barCh.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(barCh);
        }
    }

    private static PendingIntent buildLockBarRouteIntent(Context context, String route, int requestCode) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        intent.putExtra("open_route", route);
        return PendingIntent.getActivity(
                context,
                requestCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    public static synchronized void refreshLockScreenUtilityBarIfEnabled(Context context) {
        if (context == null) return;
        SharedPreferences wp = context.getSharedPreferences(WIDGET_PREFS, Context.MODE_PRIVATE);
        boolean enabled = wp.getBoolean(LOCK_BAR_ENABLED_KEY, true);
        String json = wp.getString(WIDGET_JSON_KEY, "");
        updateLockScreenUtilityBar(context, enabled, json);
    }

    public static synchronized void updateLockScreenUtilityBar(Context context, boolean enabled, String jsonPayload) {
        if (context == null) return;
        try {
            SharedPreferences wp = context.getSharedPreferences(WIDGET_PREFS, Context.MODE_PRIVATE);
            SharedPreferences.Editor ed = wp.edit().putBoolean(LOCK_BAR_ENABLED_KEY, enabled);
            String storedJson = wp.getString(WIDGET_JSON_KEY, "");
            String activeJson = (jsonPayload != null && !jsonPayload.trim().isEmpty()) ? jsonPayload : storedJson;
            if ((storedJson == null || storedJson.isEmpty()) && activeJson != null && !activeJson.isEmpty()) {
                ed.putString(WIDGET_JSON_KEY, activeJson);
            }
            ed.apply();

            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (!enabled) {
                nm.cancel(LOCK_BAR_NOTIFICATION_ID);
                return;
            }
            ensureNotificationChannel(context);

            String version = "7.3.2";
            String badge = "Ready";
            String todayLine = "";
            int taskCount = 0;
            int bookCount = 40;
            if (activeJson != null && !activeJson.isEmpty()) {
                try {
                    JSONObject obj = new JSONObject(activeJson);
                    version = obj.optString("version", "7.3.2");
                    badge = obj.optString("badge", "Ready");
                    todayLine = obj.optString("todayLine", obj.optString("body", ""));
                    taskCount = obj.optInt("taskCount", 0);
                    bookCount = obj.optInt("bookCount", 40);
                } catch (Exception ignored) {}
            }

            if (todayLine == null || todayLine.isEmpty()) {
                todayLine = bookCount + " Books · " + taskCount + " Due · Offline Vault Ready";
            }

            RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.lock_screen_utility_bar);
            rv.setTextViewText(R.id.lock_bar_title, "Pocket PDA · v" + version);
            rv.setTextViewText(R.id.lock_bar_status, todayLine);
            rv.setOnClickPendingIntent(R.id.lock_btn_today, buildLockBarRouteIntent(context, "/?tab=today", 77101));
            rv.setOnClickPendingIntent(R.id.lock_btn_library, buildLockBarRouteIntent(context, "/?view=library", 77102));
            rv.setOnClickPendingIntent(R.id.lock_btn_wednesday, buildLockBarRouteIntent(context, "/?action=wednesday", 77103));
            rv.setOnClickPendingIntent(R.id.lock_btn_meridian, buildLockBarRouteIntent(context, "/meridian/vault", 77104));
            rv.setOnClickPendingIntent(R.id.lock_btn_note, buildLockBarRouteIntent(context, "/?action=quick-note", 77105));

            Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    ? new Notification.Builder(context, LOCK_BAR_CHANNEL_ID)
                    : new Notification.Builder(context);

            builder.setSmallIcon(R.mipmap.ic_launcher)
                    .setContentTitle("Pocket PDA · v" + version + " · " + badge)
                    .setContentText(todayLine)
                    .setVisibility(Notification.VISIBILITY_PUBLIC)
                    .setCategory(Notification.CATEGORY_STATUS)
                    .setOngoing(true)
                    .setOnlyAlertOnce(true)
                    .setShowWhen(false)
                    .setContentIntent(buildLockBarRouteIntent(context, "/?tab=today", 77100));

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                builder.setCustomContentView(rv);
                builder.setCustomBigContentView(rv);
            } else {
                builder.setContent(rv);
            }

            nm.notify(LOCK_BAR_NOTIFICATION_ID, builder.build());
        } catch (Exception ignored) {}
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        String id = intent.getStringExtra("id");
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");
        String repeat = intent.getStringExtra("repeat");
        boolean isDaily = intent.getBooleanExtra("isDaily", "daily".equals(repeat));
        long triggerAt = intent.getLongExtra("triggerAt", System.currentTimeMillis());

        if (title == null || title.isEmpty()) title = "Pocket PDA Reminder";
        if (body == null || body.isEmpty()) body = "Tap to open Pocket PDA";
        if (id == null || id.isEmpty()) id = String.valueOf(System.currentTimeMillis());

        int requestCode = intent.getIntExtra("requestCode", computeRequestCode(id));

        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        long lastFiredTrigger = prefs.getLong("fired_" + id, -1L);
        long dismissedTrigger = prefs.getLong("dismissed_" + id, -1L);
        boolean alreadyHandled = (lastFiredTrigger == triggerAt) || (dismissedTrigger == triggerAt);

        if (!alreadyHandled) {
            prefs.edit().putLong("fired_" + id, triggerAt).apply();
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                ensureNotificationChannel(context);

                Intent openIntent = new Intent(context, MainActivity.class);
                openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                openIntent.putExtra("open_route", "/?tab=calendar");
                openIntent.putExtra("reminder_id", id);

                PendingIntent contentPi = PendingIntent.getActivity(
                        context,
                        requestCode,
                        openIntent,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );

                Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                        ? new Notification.Builder(context, CHANNEL_ID)
                        : new Notification.Builder(context);

                Notification.BigTextStyle bigStyle = new Notification.BigTextStyle()
                        .setBigContentTitle(title)
                        .bigText(body);
                if (id.startsWith("prayer-")) {
                    bigStyle.setSummaryText("5 Min Prior · Meaning · Window · Prayer in Christ");
                }

                Notification notification = builder
                        .setSmallIcon(R.mipmap.ic_launcher)
                        .setContentTitle(title)
                        .setContentText(body)
                        .setStyle(bigStyle)
                        .setVisibility(Notification.VISIBILITY_PUBLIC)
                        .setCategory(Notification.CATEGORY_ALARM)
                        .setOngoing(false)
                        .setAutoCancel(true)
                        .setOnlyAlertOnce(true)
                        .setContentIntent(contentPi)
                        .build();

                nm.notify(requestCode, notification);
            }
        }

        if (isDaily || "daily".equals(repeat) || "weekly".equals(repeat)) {
            long step = "weekly".equals(repeat) ? ONE_WEEK_MS : ONE_DAY_MS;
            long nextTrigger = triggerAt + step;
            long now = System.currentTimeMillis();
            while (nextTrigger <= now) {
                nextTrigger += step;
            }
            scheduleNativeAlert(context, requestCode, id, title, body, nextTrigger, isDaily || "daily".equals(repeat), repeat);
        } else {
            removeMirroredAlarm(context, requestCode);
        }
    }

    public static void dismissNotification(Context context, String id, long triggerAtMs) {
        if (context == null || id == null || id.isEmpty()) return;
        try {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.cancel(computeRequestCode(id));
                nm.cancel(id.hashCode());
            }
            if (triggerAtMs > 0) {
                context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                        .edit()
                        .putLong("dismissed_" + id, triggerAtMs)
                        .apply();
            }
        } catch (Exception ignored) {}
    }

    public static void scheduleAlarm(Context context, String id, String title, String body, long triggerAtMs, String repeat) {
        int requestCode = computeRequestCode(id);
        boolean isDaily = "daily".equals(repeat);
        scheduleNativeAlert(context, requestCode, id, title, body, triggerAtMs, isDaily, repeat);
    }

    public static void scheduleNativeAlert(
            Context context,
            int requestCode,
            String id,
            String title,
            String body,
            long triggerAtMillis,
            boolean isDaily
    ) {
        scheduleNativeAlert(context, requestCode, id, title, body, triggerAtMillis, isDaily, isDaily ? "daily" : "none");
    }

    public static void scheduleNativeAlert(
            Context context,
            int requestCode,
            String id,
            String title,
            String body,
            long triggerAtMillis,
            boolean isDaily,
            String repeat
    ) {
        if (context == null) return;
        ensureNotificationChannel(context);
        String safeId = (id != null && !id.isEmpty()) ? id : ("alarm-" + requestCode);
        String safeTitle = (title != null && !title.isEmpty()) ? title : "Pocket PDA Reminder";
        String safeBody = (body != null && !body.isEmpty()) ? body : "Tap to open Pocket PDA";
        String safeRepeat = (repeat != null && !repeat.isEmpty()) ? repeat : (isDaily ? "daily" : "none");

        saveMirroredAlarm(context, requestCode, safeId, safeTitle, safeBody, triggerAtMillis, isDaily, safeRepeat);
        armAlarm(context, requestCode, safeId, safeTitle, safeBody, triggerAtMillis, isDaily, safeRepeat);
    }

    private static void armAlarm(
            Context context,
            int requestCode,
            String id,
            String title,
            String body,
            long triggerAtMillis,
            boolean isDaily,
            String repeat
    ) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        Intent i = new Intent(context, ReminderReceiver.class);
        i.putExtra("requestCode", requestCode);
        i.putExtra("id", id);
        i.putExtra("title", title);
        i.putExtra("body", body);
        i.putExtra("repeat", repeat);
        i.putExtra("isDaily", isDaily);
        i.putExtra("triggerAt", triggerAtMillis);

        PendingIntent pi = PendingIntent.getBroadcast(
                context,
                requestCode,
                i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        long at = Math.max(triggerAtMillis, System.currentTimeMillis() + 1000L);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            if (am.canScheduleExactAlarms()) {
                try {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                } catch (SecurityException se) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                }
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            }
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        } else {
            am.setExact(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }

    public static void cancelAlarm(Context context, String id) {
        if (context == null || id == null) return;
        dismissNotification(context, id, -1L);
        cancelNativeAlert(context, computeRequestCode(id));
    }

    public static void cancelNativeAlert(Context context, int requestCode) {
        if (context == null) return;
        removeMirroredAlarm(context, requestCode);
        try {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(requestCode);
        } catch (Exception ignored) {}
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(context, ReminderReceiver.class);
        PendingIntent pi = PendingIntent.getBroadcast(
                context,
                requestCode,
                i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        am.cancel(pi);
    }

    private static synchronized void saveMirroredAlarm(
            Context context,
            int requestCode,
            String id,
            String title,
            String body,
            long triggerAtMillis,
            boolean isDaily,
            String repeat
    ) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            JSONObject root = new JSONObject(prefs.getString(ALARMS_PREFS_KEY, "{}"));
            JSONObject item = new JSONObject();
            item.put("requestCode", requestCode);
            item.put("id", id);
            item.put("title", title);
            item.put("body", body);
            item.put("triggerAtMillis", triggerAtMillis);
            item.put("isDaily", isDaily);
            item.put("repeat", repeat);
            root.put(String.valueOf(requestCode), item);
            prefs.edit().putString(ALARMS_PREFS_KEY, root.toString()).apply();
        } catch (Exception ignored) {}
    }

    private static synchronized void removeMirroredAlarm(Context context, int requestCode) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            JSONObject root = new JSONObject(prefs.getString(ALARMS_PREFS_KEY, "{}"));
            root.remove(String.valueOf(requestCode));
            prefs.edit().putString(ALARMS_PREFS_KEY, root.toString()).apply();
        } catch (Exception ignored) {}
    }

    public static synchronized void rescheduleStoredAlarmsOnBoot(Context context) {
        if (context == null) return;
        ensureNotificationChannel(context);
        refreshLockScreenUtilityBarIfEnabled(context);
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            JSONObject root = new JSONObject(prefs.getString(ALARMS_PREFS_KEY, "{}"));
            long now = System.currentTimeMillis();
            List<String> keysToRemove = new ArrayList<>();
            boolean mutated = false;

            Iterator<String> it = root.keys();
            while (it.hasNext()) {
                String key = it.next();
                JSONObject item = root.optJSONObject(key);
                if (item == null) {
                    keysToRemove.add(key);
                    mutated = true;
                    continue;
                }
                int requestCode = item.optInt("requestCode", -1);
                String id = item.optString("id", "");
                String title = item.optString("title", "Pocket PDA Reminder");
                String body = item.optString("body", "Tap to open Pocket PDA");
                long triggerAtMillis = item.optLong("triggerAtMillis", 0L);
                boolean isDaily = item.optBoolean("isDaily", false);
                String repeat = item.optString("repeat", isDaily ? "daily" : "none");
                if (requestCode < 0 || triggerAtMillis <= 0L) {
                    keysToRemove.add(key);
                    mutated = true;
                    continue;
                }

                if (isDaily || "daily".equals(repeat)) {
                    while (triggerAtMillis <= now) {
                        triggerAtMillis += ONE_DAY_MS;
                    }
                    item.put("triggerAtMillis", triggerAtMillis);
                    mutated = true;
                    armAlarm(context, requestCode, id, title, body, triggerAtMillis, true, "daily");
                } else if ("weekly".equals(repeat)) {
                    while (triggerAtMillis <= now) {
                        triggerAtMillis += ONE_WEEK_MS;
                    }
                    item.put("triggerAtMillis", triggerAtMillis);
                    mutated = true;
                    armAlarm(context, requestCode, id, title, body, triggerAtMillis, false, "weekly");
                } else {
                    if (triggerAtMillis < now - OVERDUE_BOOT_GRACE_MS) {
                        // Skip stale one-off alarms (>15 minutes overdue) so reboot never fires a stale burst
                        keysToRemove.add(key);
                        mutated = true;
                        continue;
                    }
                    long armAt = Math.max(triggerAtMillis, now + 2000L);
                    armAlarm(context, requestCode, id, title, body, armAt, false, "none");
                }
            }

            for (String k : keysToRemove) {
                root.remove(k);
            }
            if (mutated) {
                prefs.edit().putString(ALARMS_PREFS_KEY, root.toString()).apply();
            }
        } catch (Exception ignored) {}
    }
}
