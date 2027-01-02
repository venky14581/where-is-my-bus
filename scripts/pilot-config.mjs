// Read-only local checks. Never display config values or contact any provider.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { pathToFileURL } from 'node:url';

const present = value => typeof value === 'string' && !!value.trim() && !value.includes('...');

export function configIssues({ web, android, options, payments, signing, base, paths, hasKey }) {
  const issues = [];
  const project = web.VITE_FIREBASE_PROJECT_ID;
  if (!present(project) || project.startsWith('demo-') || web.VITE_USE_EMULATORS === 'true' ||
      !['API_KEY','APP_ID','AUTH_DOMAIN','DATABASE_URL'].every(k => present(web['VITE_FIREBASE_' + k]))) {
    issues.push('Configure the pilot web app in dashboard/.env.local and disable emulators.');
  }
  const info = android.project_info ?? {};
  const client = android.client?.find(c =>
    c.client_info?.android_client_info?.package_name === 'edu.amrita.where_is_my_bus');
  // Restrict matches to the Android block. Other platforms may reference
  // the right project while the installed app points to a different one.
  const block = options.match(/\bandroid\s*=\s*(?:const\s+)?FirebaseOptions\s*\(([\s\S]*?)\)\s*;/)?.[1] ?? '';
  const fields = Object.fromEntries(Array.from(block.matchAll(/\b(\w+)\s*:\s*['"]([^'"]+)['"]/g),
    ([, key, value]) => [key, value]));
  if (!client || !present(info.project_id) || info.project_id !== project ||
      !info.firebase_url?.startsWith('https://') || info.firebase_url !== web.VITE_FIREBASE_DATABASE_URL ||
      !present(info.project_number) || !present(client.client_info.mobilesdk_app_id) ||
      fields.projectId !== project || fields.messagingSenderId !== info.project_number ||
      fields.appId !== client.client_info.mobilesdk_app_id || fields.databaseURL !== info.firebase_url ||
      !client.api_key?.some(key => present(key.current_key) && fields.apiKey === key.current_key)) {
    issues.push('Match Android app ID, FCM sender, project and database URL across Firebase options, google-services.json and dashboard.');
  }
  if (!payments.RAZORPAY_KEY_ID?.startsWith('rzp_test_') ||
      !['RAZORPAY_KEY_ID','RAZORPAY_KEY_SECRET','RAZORPAY_WEBHOOK_SECRET'].every(k => present(payments[k])) ||
      payments.RAZORPAY_KEY_SECRET === payments.RAZORPAY_WEBHOOK_SECRET) {
    issues.push('Set Razorpay test keys and a separate webhook secret in functions/.env.');
  }
  if (!hasKey || !['ANDROID_KEYSTORE_PATH','ANDROID_KEY_ALIAS','ANDROID_STORE_PASSWORD','ANDROID_KEY_PASSWORD']
      .every(k => present(signing[k]))) {
    issues.push('Provide the release keystore and all four signing environment variables.');
  }
  if (/demo routes/i.test(base._note ?? '') || !base.routes?.length || !base.buses?.length ||
      base.routes.some(r => !paths[r.id]?.polyline || paths[r.id]?.distanceFromStartM?.length !== r.stops.length)) {
    issues.push('Replace demo routes and buses with approved data and regenerate road paths.');
  }
  return issues;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = path => existsSync(path) ? readFileSync(path, 'utf8') : '';
  try {
    const key = process.env.ANDROID_KEYSTORE_PATH;
    const issues = configIssues({
      web: parseEnv(read('dashboard/.env.local')),
      android: JSON.parse(read('app/android/app/google-services.json') || '{}'),
      options: read('app/lib/firebase_options.dart'),
      payments: parseEnv(read('functions/.env')),
      signing: process.env,
      hasKey: !!key && existsSync(key) && statSync(key).isFile(),
      base: JSON.parse(read('data/base-data.json')),
      paths: JSON.parse(read('data/route-paths.json')),
    });
    for (const issue of issues) console.error('- ' + issue);
    if (issues.length) process.exitCode = 1;
    else console.log('Local pilot settings agree. Provider access and on-device delivery still require verification.');
  } catch {
    console.error('Cannot parse local configuration. Check file permissions and JSON syntax.');
    process.exitCode = 2;
  }
}
