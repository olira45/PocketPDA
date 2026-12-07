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

public class ReminderReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "pocket_pda_reminders";
    private static final String PREFS_NAME = "pocket_pda_reminder_state";

    @Override
    public void onReceive(Context context, Intent intent) {
        String id = intent.getStringExtra("id");
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");
        String repeat = intent.getStringExtra("repeat");
        long triggerAt = intent.getLongExtra("triggerAt", System.currentTimeMillis());

        if (title == null || title.isEmpty()) title = "Pocket Library Reminder";
        if (body == null || body.isEmpty()) body = "Tap to open Pocket Library PDA";
        if (id == null || id.isEmpty()) id = String.valueOf(System.currentTimeMillis());

        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        long lastFiredTrigger = prefs.getLong("fired_" + id, -1L);
        long dismissedTrigger = prefs.getLong("dismissed_" + id, -1L);
        boolean alreadyHandled = (lastFiredTrigger == triggerAt) || (dismissedTrigger == triggerAt);

        if (!alreadyHandled) {
            prefs.edit().putLong("fired_" + id, triggerAt).apply();
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    NotificationChannel ch = new NotificationChannel(
                            CHANNEL_ID,
                            "PDA Reminders",
                            NotificationManager.IMPORTANCE_HIGH
                    );
                    ch.setDescription("Reading, task, and calendar reminders from Pocket Library PDA");
                    nm.createNotificationChannel(ch);
                }

                Intent openIntent = new Intent(context, MainActivity.class);
                openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                openIntent.putExtra("open_route", "/?tab=reminders");
                openIntent.putExtra("reminder_id", id);

                PendingIntent contentPi = PendingIntent.getActivity(
                        context,
                        id.hashCode(),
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
                        .setOngoing(false)
                        .setAutoCancel(true)
                        .setOnlyAlertOnce(true)
                        .setContentIntent(contentPi)
                        .build();

                nm.notify(id.hashCode(), notification);
            }
        }

        if ("daily".equals(repeat) || "weekly".equals(repeat)) {
            long step = "daily".equals(repeat) ? 24L * 60L * 60L * 1000L : 7L * 24L * 60L * 60L * 1000L;
            long nextTrigger = triggerAt + step;
            long now = System.currentTimeMillis();
            while (nextTrigger <= now) {
                nextTrigger += step;
            }
            scheduleAlarm(context, id, title, body, nextTrigger, repeat);
        }
    }

    public static void dismissNotification(Context context, String id, long triggerAtMs) {
        if (context == null || id == null || id.isEmpty()) return;
        try {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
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
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(context, ReminderReceiver.class);
        i.putExtra("id", id);
        i.putExtra("title", title);
        i.putExtra("body", body);
        i.putExtra("repeat", repeat);
        i.putExtra("triggerAt", triggerAtMs);

        PendingIntent pi = PendingIntent.getBroadcast(
                context,
                id.hashCode(),
                i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        long at = Math.max(triggerAtMs, System.currentTimeMillis() + 1000L);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        } else {
            am.set(AlarmManager.RTC_WAKEUP, at, pi);
        }
    }

    public static void cancelAlarm(Context context, String id) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (id == null) return;
        dismissNotification(context, id, -1L);
        if (am == null) return;
        Intent i = new Intent(context, ReminderReceiver.class);
        PendingIntent pi = PendingIntent.getBroadcast(
                context,
                id.hashCode(),
                i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        am.cancel(pi);
    }
}
