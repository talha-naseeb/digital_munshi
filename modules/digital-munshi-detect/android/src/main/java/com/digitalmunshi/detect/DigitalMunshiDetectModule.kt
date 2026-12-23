package com.digitalmunshi.detect

import android.Manifest
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Settings
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * SCAFFOLD — Expo module jo JS bridge
 * (src/features/detect/native-bridge.ts) ko poora karta hai:
 * events onSmsReceived / onNotificationReceived, SMS permission,
 * notification access ki haalat/setting.
 *
 * Device stage par dev build mein ye asal chalega; abhi koi build
 * nahi chalaya gaya, is liye API ki choti tafseel (permission
 * callback waghera) wahan confirm hogi.
 */
class DigitalMunshiDetectModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("DigitalMunshiDetect")

        Events("onSmsReceived", "onNotificationReceived")

        OnCreate {
            DetectEventBus.smsListener = { event ->
                sendEvent(
                    "onSmsReceived",
                    mapOf(
                        "sender" to event.sender,
                        "body" to event.body,
                        "timestamp" to event.timestamp,
                    )
                )
            }
            DetectEventBus.notificationListener = { event ->
                sendEvent(
                    "onNotificationReceived",
                    mapOf(
                        "packageName" to event.packageName,
                        "title" to event.title,
                        "text" to event.text,
                        "timestamp" to event.timestamp,
                    )
                )
            }
            // TODO(device): app band honay ke doran queue hue events
            // yahan nikaal kar ek ek kar ke bhejein.
        }

        OnDestroy {
            DetectEventBus.smsListener = null
            DetectEventBus.notificationListener = null
        }

        AsyncFunction("requestSmsPermission") {
            val context = appContext.reactContext
                ?: return@AsyncFunction false
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.RECEIVE_SMS,
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                val activity = appContext.currentActivity
                    ?: return@AsyncFunction false
                ActivityCompat.requestPermissions(
                    activity,
                    arrayOf(Manifest.permission.RECEIVE_SMS),
                    4101,
                )
                // TODO(device): asal result permission callback se
                // wapas karna hai; scaffold mein abhi ki haalat jati hai.
            }
            granted
        }

        // App band honay ke doran queue hue events JS ko do (ek dafa).
        // OTP queue mein kabhi gaya hi nahi (guard pehle chala tha).
        AsyncFunction("drainQueuedEvents") {
            val context = appContext.reactContext
                ?: return@AsyncFunction emptyList<Map<String, Any>>()
            DetectEventBus.drainQueue(context)
        }

        AsyncFunction("isNotificationAccessGranted") {
            val context = appContext.reactContext
                ?: return@AsyncFunction false
            val enabled = Settings.Secure.getString(
                context.contentResolver,
                "enabled_notification_listeners",
            ) ?: return@AsyncFunction false
            val component = ComponentName(
                context,
                DetectNotificationListener::class.java,
            )
            enabled.split(":").any {
                ComponentName.unflattenFromString(it) == component
            }
        }

        AsyncFunction("openNotificationAccessSettings") {
            val context = appContext.reactContext
                ?: return@AsyncFunction false
            val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            true
        }
    }
}
