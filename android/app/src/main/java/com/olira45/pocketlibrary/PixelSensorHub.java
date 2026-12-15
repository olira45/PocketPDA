package com.olira45.pocketlibrary;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import org.json.JSONObject;

public class PixelSensorHub implements SensorEventListener {
    public interface SensorFrameListener {
        void onSensorFrame(String jsonPayload);
    }

    private static final long FRAME_INTERVAL_MS = 80L; // ~12 Hz UI-safe throttle
    private static final int VIB_WINDOW = 48;
    private static final int BARO_RING_MAX = 64;

    private final SensorManager sensorManager;
    private final Sensor barometer;
    private final Sensor accelerometer;
    private final Sensor gyroscope;
    private final Sensor magnetometer;
    private final Sensor rotationVector;
    private final Sensor lightSensor;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private SensorFrameListener listener;
    private boolean active = false;
    private long lastEmitMs = 0L;

    // Latest raw readings
    private float pressureHpa = 0f;
    private boolean hasPressure = false;
    private final double[] baroRing = new double[BARO_RING_MAX];
    private int baroCount = 0;
    private int baroIdx = 0;

    private final float[] accel = new float[3];
    private boolean hasAccel = false;
    private final float[] gyro = new float[3];
    private boolean hasGyro = false;
    private final float[] mag = new float[3];
    private boolean hasMag = false;
    private float lux = 0f;
    private boolean hasLight = false;

    // Orientation / inclinometer
    private float pitchDeg = 0f;
    private float rollDeg = 0f;
    private float azimuthDeg = 0f;
    private boolean hasRotationVec = false;

    // Vibration analyzer (48-sample linear acceleration window)
    private final float[] vibSamplesG = new float[VIB_WINDOW];
    private final long[] vibTimesMs = new long[VIB_WINDOW];
    private int vibIdx = 0;
    private int vibCount = 0;

    public PixelSensorHub(Context context) {
        this.sensorManager = (SensorManager) context.getApplicationContext().getSystemService(Context.SENSOR_SERVICE);
        if (this.sensorManager != null) {
            this.barometer = sensorManager.getDefaultSensor(Sensor.TYPE_PRESSURE);
            this.accelerometer = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
            this.gyroscope = sensorManager.getDefaultSensor(Sensor.TYPE_GYROSCOPE);
            this.magnetometer = sensorManager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
            this.rotationVector = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            this.lightSensor = sensorManager.getDefaultSensor(Sensor.TYPE_LIGHT);
        } else {
            this.barometer = null;
            this.accelerometer = null;
            this.gyroscope = null;
            this.magnetometer = null;
            this.rotationVector = null;
            this.lightSensor = null;
        }
    }

    public boolean isRunning() {
        return active;
    }

    public String getCapabilitiesJson() {
        try {
            JSONObject obj = new JSONObject();
            obj.put("barometer", barometer != null);
            obj.put("barometerName", barometer != null ? safeStr(barometer.getName()) : "");
            obj.put("barometerVendor", barometer != null ? safeStr(barometer.getVendor()) : "");

            obj.put("accelerometer", accelerometer != null);
            obj.put("accelerometerName", accelerometer != null ? safeStr(accelerometer.getName()) : "");

            obj.put("gyroscope", gyroscope != null);
            obj.put("gyroscopeName", gyroscope != null ? safeStr(gyroscope.getName()) : "");

            obj.put("magnetometer", magnetometer != null);
            obj.put("magnetometerName", magnetometer != null ? safeStr(magnetometer.getName()) : "");

            obj.put("rotationVector", rotationVector != null);
            obj.put("light", lightSensor != null);
            obj.put("lightName", lightSensor != null ? safeStr(lightSensor.getName()) : "");
            return obj.toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    public synchronized void start(SensorFrameListener frameListener) {
        this.listener = frameListener;
        if (sensorManager == null) return;
        if (active) return;

        int rate = SensorManager.SENSOR_DELAY_UI;
        if (barometer != null) sensorManager.registerListener(this, barometer, rate);
        if (accelerometer != null) sensorManager.registerListener(this, accelerometer, rate);
        if (gyroscope != null) sensorManager.registerListener(this, gyroscope, rate);
        if (magnetometer != null) sensorManager.registerListener(this, magnetometer, rate);
        if (rotationVector != null) sensorManager.registerListener(this, rotationVector, rate);
        if (lightSensor != null) sensorManager.registerListener(this, lightSensor, rate);

        active = true;
        lastEmitMs = 0L;
        emitFrameIfDue(true);
    }

    public synchronized void stop() {
        if (sensorManager != null && active) {
            try {
                sensorManager.unregisterListener(this);
            } catch (Exception ignored) {}
        }
        active = false;
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event == null || event.sensor == null || event.values == null) return;
        int type = event.sensor.getType();
        if (type == Sensor.TYPE_PRESSURE && event.values.length >= 1) {
            pressureHpa = event.values[0];
            hasPressure = true;
            baroRing[baroIdx] = pressureHpa;
            baroIdx = (baroIdx + 1) % BARO_RING_MAX;
            if (baroCount < BARO_RING_MAX) baroCount++;
        } else if (type == Sensor.TYPE_ACCELEROMETER && event.values.length >= 3) {
            accel[0] = event.values[0];
            accel[1] = event.values[1];
            accel[2] = event.values[2];
            hasAccel = true;

            // Record linear acceleration magnitude in g (gravity ~9.80665 m/s^2)
            float magG = (float) Math.sqrt(accel[0] * accel[0] + accel[1] * accel[1] + accel[2] * accel[2]) / 9.80665f;
            vibSamplesG[vibIdx] = magG;
            vibTimesMs[vibIdx] = SystemClock.elapsedRealtime();
            vibIdx = (vibIdx + 1) % VIB_WINDOW;
            if (vibCount < VIB_WINDOW) vibCount++;

            if (!hasRotationVec) {
                double norm = Math.sqrt(accel[0] * accel[0] + accel[1] * accel[1] + accel[2] * accel[2]);
                if (norm > 0.1) {
                    pitchDeg = (float) Math.toDegrees(Math.atan2(-accel[0], Math.sqrt(accel[1] * accel[1] + accel[2] * accel[2])));
                    rollDeg = (float) Math.toDegrees(Math.atan2(accel[1], accel[2]));
                }
            }
            updateCompassAzimuth();
        } else if (type == Sensor.TYPE_GYROSCOPE && event.values.length >= 3) {
            gyro[0] = event.values[0];
            gyro[1] = event.values[1];
            gyro[2] = event.values[2];
            hasGyro = true;
        } else if (type == Sensor.TYPE_MAGNETIC_FIELD && event.values.length >= 3) {
            mag[0] = event.values[0];
            mag[1] = event.values[1];
            mag[2] = event.values[2];
            hasMag = true;
            updateCompassAzimuth();
        } else if (type == Sensor.TYPE_ROTATION_VECTOR && event.values.length >= 3) {
            hasRotationVec = true;
            float[] rotMatrix = new float[9];
            float[] orient = new float[3];
            try {
                SensorManager.getRotationMatrixFromVector(rotMatrix, event.values);
                SensorManager.getOrientation(rotMatrix, orient);
                pitchDeg = (float) Math.toDegrees(orient[1]);
                rollDeg = (float) Math.toDegrees(orient[2]);
                if (!hasMag) {
                    float az = (float) Math.toDegrees(orient[0]);
                    azimuthDeg = (az + 360f) % 360f;
                }
            } catch (Exception ignored) {}
        } else if (type == Sensor.TYPE_LIGHT && event.values.length >= 1) {
            lux = event.values[0];
            hasLight = true;
        }

        emitFrameIfDue(false);
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        // No-op
    }

    private void updateCompassAzimuth() {
        if (!hasAccel || !hasMag) return;
        float[] rot = new float[9];
        float[] inc = new float[9];
        if (SensorManager.getRotationMatrix(rot, inc, accel, mag)) {
            float[] orient = new float[3];
            SensorManager.getOrientation(rot, orient);
            float deg = (float) Math.toDegrees(orient[0]);
            azimuthDeg = (deg + 360f) % 360f;
        }
    }

    private void emitFrameIfDue(boolean force) {
        long now = SystemClock.elapsedRealtime();
        if (!force && (now - lastEmitMs) < FRAME_INTERVAL_MS) return;
        lastEmitMs = now;
        final SensorFrameListener target = this.listener;
        if (target == null || !active) return;

        final String json = buildFrameJson(now);
        mainHandler.post(() -> {
            if (active && listener != null) {
                listener.onSensorFrame(json);
            }
        });
    }

    private String buildFrameJson(long nowMs) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("timestampMs", System.currentTimeMillis());

            // Barometer + ISA altitude + storm forecast
            double altMeters = hasPressure
                    ? 44330.0 * (1.0 - Math.pow(Math.max(100.0, pressureHpa) / 1013.25, 1.0 / 5.255))
                    : 0.0;
            double trendDelta = 0.0;
            if (hasPressure && baroCount >= 2) {
                int oldestSlot = (baroIdx - baroCount + BARO_RING_MAX) % BARO_RING_MAX;
                trendDelta = pressureHpa - baroRing[oldestSlot];
            }
            String forecast;
            if (!hasPressure) {
                forecast = "Unavailable";
            } else if (trendDelta <= -1.5) {
                forecast = "Falling Rapidly (Storm Watch)";
            } else if (trendDelta <= -0.4) {
                forecast = "Falling (Changing)";
            } else if (trendDelta >= 0.5) {
                forecast = "Rising (Clearing)";
            } else {
                forecast = "Steady";
            }

            obj.put("hasPressure", hasPressure);
            obj.put("pressureHpa", round2(pressureHpa));
            obj.put("altitudeMeters", round1(altMeters));
            obj.put("trendDeltaHpa", round2(trendDelta));
            obj.put("stormForecast", forecast);

            // Accelerometer / Gyro / Bubble Level
            obj.put("hasAccel", hasAccel);
            obj.put("ax", round3(accel[0]));
            obj.put("ay", round3(accel[1]));
            obj.put("az", round3(accel[2]));
            obj.put("hasGyro", hasGyro);
            obj.put("gx", round3(gyro[0]));
            obj.put("gy", round3(gyro[1]));
            obj.put("gz", round3(gyro[2]));
            obj.put("pitchDeg", round1(pitchDeg));
            obj.put("rollDeg", round1(rollDeg));

            // 48-sample linear vibration RMS (g) + zero-crossing dominant Hz
            double rmsG = 0.0;
            double dominantHz = 0.0;
            if (vibCount >= 6) {
                double sum = 0.0;
                int start = (vibIdx - vibCount + VIB_WINDOW) % VIB_WINDOW;
                for (int i = 0; i < vibCount; i++) {
                    sum += vibSamplesG[(start + i) % VIB_WINDOW];
                }
                double mean = sum / vibCount;
                double sqSum = 0.0;
                int zeroCrossings = 0;
                double prevCentered = vibSamplesG[start] - mean;
                for (int i = 0; i < vibCount; i++) {
                    double centered = vibSamplesG[(start + i) % VIB_WINDOW] - mean;
                    sqSum += centered * centered;
                    if (i > 0 && ((prevCentered < 0 && centered >= 0) || (prevCentered >= 0 && centered < 0))) {
                        zeroCrossings++;
                    }
                    prevCentered = centered;
                }
                rmsG = Math.sqrt(sqSum / vibCount);
                long firstTs = vibTimesMs[start];
                long lastTs = vibTimesMs[(start + vibCount - 1) % VIB_WINDOW];
                double spanSec = Math.max(0.05, (lastTs - firstTs) / 1000.0);
                dominantHz = (zeroCrossings / 2.0) / spanSec;
            }
            obj.put("rmsAccelG", round4(rmsG));
            obj.put("dominantHz", round1(dominantHz));

            // Magnetometer & Light
            double magTotal = hasMag ? Math.sqrt(mag[0] * mag[0] + mag[1] * mag[1] + mag[2] * mag[2]) : 0.0;
            obj.put("hasMag", hasMag);
            obj.put("mx", round1(mag[0]));
            obj.put("my", round1(mag[1]));
            obj.put("mz", round1(mag[2]));
            obj.put("magMicroTesla", round1(magTotal));
            obj.put("azimuthDeg", Math.round(azimuthDeg) % 360);

            obj.put("hasLight", hasLight);
            obj.put("lux", round1(lux));
            obj.put("elapsedMs", nowMs);
            return obj.toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    private static String safeStr(String s) {
        return s == null ? "" : s;
    }

    private static double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    private static double round3(double v) {
        return Math.round(v * 1000.0) / 1000.0;
    }

    private static double round4(double v) {
        return Math.round(v * 10000.0) / 10000.0;
    }
}
