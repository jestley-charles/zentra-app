# ZENTRA

Personal finance, allowance, bills, and savings tracker built with React, Vite, Tailwind CSS, and Capacitor for Android.

## Local Development

```bash
npm install
npm run dev
```

## Build & Sync Android

```bash
npm run build
npx cap sync android
```

## Release build

The "Build Android release" workflow builds an `.aab` for Google Play and an `.apk` for testing on a phone. Download both from the workflow run's artifacts.

Signing uses two repository secrets. Without them, the build is unsigned.

| Secret | Value |
| --- | --- |
| `ZENTRA_KEYSTORE_BASE64` | The upload keystore, base64-encoded |
| `ZENTRA_KEYSTORE_PASSWORD` | The keystore password |

Raise `versionCode` in `android/app/build.gradle` before every Play upload.
