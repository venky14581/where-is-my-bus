import { test, expect } from 'vitest';
import { configIssues } from '../../scripts/pilot-config.mjs';

const pilot = {
  web: { VITE_FIREBASE_PROJECT_ID: 'pilot', VITE_FIREBASE_API_KEY: 'key', VITE_FIREBASE_APP_ID: 'web',
    VITE_FIREBASE_AUTH_DOMAIN: 'pilot.firebaseapp.com', VITE_FIREBASE_DATABASE_URL: 'https://pilot.firebaseio.com' },
  android: { project_info: { project_id: 'pilot', project_number: '123', firebase_url: 'https://pilot.firebaseio.com' },
    client: [{ api_key: [{ current_key: 'android-key' }], client_info: { android_client_info: { package_name: 'edu.amrita.where_is_my_bus' }, mobilesdk_app_id: 'mobile' } }] },
  options: `static const FirebaseOptions android = FirebaseOptions(
    apiKey: 'android-key', appId: 'mobile', projectId: 'pilot',
    messagingSenderId: '123', databaseURL: 'https://pilot.firebaseio.com',
  );`,
  payments: { RAZORPAY_KEY_ID: 'rzp_test_fixture', RAZORPAY_KEY_SECRET: 'fixture', RAZORPAY_WEBHOOK_SECRET: 'other' },
  signing: { ANDROID_KEYSTORE_PATH: '/example', ANDROID_KEY_ALIAS: 'app', ANDROID_STORE_PASSWORD: 'fixture', ANDROID_KEY_PASSWORD: 'fixture' },
  hasKey: true,
  base: { routes: [{ id: 'r', stops: [{}, {}] }], buses: [{}] },
  paths: { r: { polyline: 'x', distanceFromStartM: [0, 1] } },
};

test('matching local pilot configuration passes without contacting services', () => {
  expect(configIssues(pilot)).toEqual([]);
});
test('demo data, mismatched sender, missing signer and live keys are reported without secrets', () => {
  const errors = configIssues({ ...pilot, options: pilot.options.replace('123','456'), hasKey: false,
    payments: { ...pilot.payments, RAZORPAY_KEY_ID: 'rzp_live_fixture' },
    base: { ...pilot.base, _note: 'Demo routes' } });
  expect(errors).toHaveLength(4);
  expect(errors.join(' ')).not.toContain('fixture');
});

test('matching web options cannot hide incorrect Android settings', () => {
  const options = pilot.options.replace('123', '456') + pilot.options.replace('android =', 'web =');
  expect(configIssues({ ...pilot, options })).toHaveLength(1);
});
