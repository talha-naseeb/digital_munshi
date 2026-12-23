package com.digitalmunshi.detect

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * SCAFFOLD — NayaPay/SadaPay/bank app ki notification sunne wala.
 * User ko system Settings se "Notification access" on karna parta hai.
 * OTP guard yahan bhi sab se pehle: OTP notification aage nahi jati.
 *
 * Device stage par confirm karna hai:
 *  - Har app ka asal package naam (neeche walay ANDAAZAY hain).
 *  - Notification ki asal shakal (title/text mein rakam kahan hoti hai).
 */
class DetectNotificationListener : NotificationListenerService() {

    companion object {
        // TODO(device): asal package naam Talha ke phone se confirm karein.
        private val WATCHED_PACKAGES = setOf(
            "com.ptcl.easypaisa", // Easypaisa (andaaza)
            "com.techlogix.mobilinkcustomer", // JazzCash (andaaza)
            "com.nayapay.app", // NayaPay (andaaza)
            "com.sadapay.app", // SadaPay (andaaza)
            // Bank apps: chuna hua bank jo ho, us ka package yahan aayega.
        )
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        if (sbn.packageName !in WATCHED_PACKAGES) return
        val extras = sbn.notification.extras
        val title = extras.getCharSequence("android.title")?.toString() ?: ""
        val text = extras.getCharSequence("android.bigText")?.toString()
            ?: extras.getCharSequence("android.text")?.toString()
            ?: ""
        if (text.isBlank() && title.isBlank()) return
        // OTP — yahin khatam. Aage kuch nahi jata.
        if (OtpGuard.isOtpMessage("$title $text")) return
        DetectEventBus.emitNotification(
            this,
            DetectEventBus.NotificationEvent(
                packageName = sbn.packageName,
                title = title,
                text = text,
                timestamp = sbn.postTime,
            )
        )
    }
}
