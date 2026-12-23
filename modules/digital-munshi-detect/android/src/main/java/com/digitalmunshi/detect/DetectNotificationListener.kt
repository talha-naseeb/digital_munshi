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
        // Asal package naam — Talha ke Pixel 8 se confirm (2026-12-24).
        // Easypaisa ka purana andaaza (com.ptcl.easypaisa) ghalat tha,
        // is liye us ki notification app tak pohanchti hi nahi thi.
        private val WATCHED_PACKAGES = setOf(
            "pk.com.telenor.phoenix", // Easypaisa (asal)
            "com.techlogix.mobilinkcustomer", // JazzCash (asal)
            "com.nayapay.app", // NayaPay (asal)
            "com.sadapay.app", // SadaPay (asal)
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
