import {existsSync} from 'node:fs';
import {rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';

import {minute, runAsync} from './process.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const android = path.join(root, 'android');
/** The release APK that the Android test task installs on the emulator. */
export const androidAPK = path.join(android, 'app/build/outputs/apk/release/app-release.apk');

/**
 * Build the release APK without a device. CI builds before booting the emulator, because Gradle
 * would otherwise starve it and the launcher would stop responding.
 */
export async function buildAndroid() {
  // Match the emulator ABI of this host, like the iOS build matches its simulator architecture.
  const architecture = {arm64: 'arm64-v8a', x64: 'x86_64'}[process.arch];
  if (!architecture)
    throw new Error(`Unsupported Android emulator host architecture: ${process.arch}`);
  // Never install an APK left over from an earlier build.
  await rm(androidAPK, {force: true});
  const expo = path.join(root, 'node_modules/.bin/expo');
  // Apply app.json native settings to existing projects too.
  await runAsync(expo, ['prebuild', '--platform', 'android', '--no-install'], {cwd: root});
  // The same Gradle task as `expo run:android --variant release`. It also bundles the JavaScript.
  await runAsync(
    path.join(android, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew'),
    [
      'app:assembleRelease',
      '-x',
      'lint',
      '-x',
      'test',
      '--configure-on-demand',
      `-PreactNativeArchitectures=${architecture}`,
    ],
    {cwd: android, env: {...process.env, ANDROID_HOME: androidSDK()}, timeout: 45 * minute},
  );
  process.stdout.write(`Built Android release APK for ${architecture}.\n`);
}

// Gradle only reads ANDROID_HOME, so find the SDK like `expo run:android` does.
function androidSDK() {
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT;
  if (sdk) return sdk;
  const home = os.homedir();
  const defaults = {
    darwin: [path.join(home, 'Library/Android/sdk')],
    linux: [path.join(home, 'Android/Sdk'), path.join(home, 'Android/sdk')],
    win32: [path.join(home, 'AppData/Local/Android/Sdk')],
  }[process.platform];
  const location = defaults?.find((directory) => existsSync(directory));
  if (!location) throw new Error('Set ANDROID_HOME to the Android SDK location.');
  return location;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildAndroid();
