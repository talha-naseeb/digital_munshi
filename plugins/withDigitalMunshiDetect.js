/**
 * SCAFFOLD — config plugin (device stage ke liye).
 *
 * Asal raasta modules/digital-munshi-detect ka apna AndroidManifest
 * hai, jo dev build (expo prebuild) par khud merge ho jata hai.
 * Ye plugin sirf backup raasta hai: agar kabhi module manifest merge
 * na ho, to app.json ke plugins mein "./plugins/withDigitalMunshiDetect"
 * jodne se permissions + receiver + service app manifest mein aa
 * jayenge. Dono ek saath na lagayein (duplicate declaration).
 *
 * Abhi ye plugin app.json mein NAHI hai — permissions sirf device
 * stage par mangi jayengi.
 */
const { withAndroidManifest } = require('@expo/config-plugins');

const RECEIVER = {
  $: {
    'android:name': 'com.digitalmunshi.detect.SmsReceiver',
    'android:enabled': 'true',
    'android:exported': 'true',
    'android:permission': 'android.permission.BROADCAST_SMS',
  },
  'intent-filter': [
    {
      $: { 'android:priority': '999' },
      action: [
        { $: { 'android:name': 'android.provider.Telephony.SMS_RECEIVED' } },
      ],
    },
  ],
};

const SERVICE = {
  $: {
    'android:name': 'com.digitalmunshi.detect.DetectNotificationListener',
    'android:enabled': 'true',
    'android:exported': 'false',
    'android:label': 'Digital Munshi Auto Detect',
    'android:permission':
      'android.permission.BIND_NOTIFICATION_LISTENER_SERVICE',
  },
  'intent-filter': [
    {
      action: [
        {
          $: {
            'android:name':
              'android.service.notification.NotificationListenerService',
          },
        },
      ],
    },
  ],
};

function withDigitalMunshiDetect(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;

    manifest['uses-permission'] = manifest['uses-permission'] ?? [];
    for (const permission of [
      'android.permission.RECEIVE_SMS',
      'android.permission.POST_NOTIFICATIONS',
    ]) {
      if (
        !manifest['uses-permission'].some(
          (entry) => entry.$?.['android:name'] === permission,
        )
      ) {
        manifest['uses-permission'].push({
          $: { 'android:name': permission },
        });
      }
    }

    const application = manifest.application?.[0];
    if (application) {
      application.receiver = application.receiver ?? [];
      if (
        !application.receiver.some(
          (entry) =>
            entry.$?.['android:name'] === 'com.digitalmunshi.detect.SmsReceiver',
        )
      ) {
        application.receiver.push(RECEIVER);
      }
      application.service = application.service ?? [];
      if (
        !application.service.some(
          (entry) =>
            entry.$?.['android:name'] ===
            'com.digitalmunshi.detect.DetectNotificationListener',
        )
      ) {
        application.service.push(SERVICE);
      }
    }
    return config;
  });
}

module.exports = withDigitalMunshiDetect;
