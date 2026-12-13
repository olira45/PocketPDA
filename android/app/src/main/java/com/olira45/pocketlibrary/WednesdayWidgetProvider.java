package com.olira45.pocketlibrary;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

public class WednesdayWidgetProvider extends AppWidgetProvider {
    private static PendingIntent openRoute(Context ctx, int code, String route) {
        Intent i = new Intent(ctx, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        i.putExtra("open_route", route);
        return PendingIntent.getActivity(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.wednesday_widget);
            v.setOnClickPendingIntent(R.id.wed_widget_root, openRoute(ctx, 5101, "/?action=wednesday"));
            v.setOnClickPendingIntent(R.id.wed_btn_talk, openRoute(ctx, 5102, "/?action=wednesday"));
            v.setOnClickPendingIntent(R.id.wed_btn_veronica, openRoute(ctx, 5103, "/?action=wednesday"));
            v.setOnClickPendingIntent(R.id.wed_btn_scan, openRoute(ctx, 5104, "/?action=scan-note"));
            mgr.updateAppWidget(id, v);
        }
    }
}