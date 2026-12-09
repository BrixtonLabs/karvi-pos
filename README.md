# Karvi

**Business, Simplified.**

Karvi is an open-source POS & Business Management app for small businesses. Record sales, manage products and customers, and keep track of your business from your phone.

## Tech stack

- React Native + Expo (SDK 58)
- Expo Router
- TypeScript
- React Native Reanimated
- React Native SVG

## Getting started

```bash
pnpm install
pnpm start
```

Scan the QR code with Expo Go on your phone, or press `a` to open the Android emulator.

## Project structure

```
assets/
  brand/            Source SVGs for the logo and app icon
  images/icons/     App icon, Android adaptive icon layers, favicon
  images/splash/    Native splash screen logo
src/
  app/              Routes (Expo Router)
  components/
    brand/          Karvi logo mark and wordmark
    feedback/       Loaders and status indicators
    illustrations/  Storefront, skyline, hills and other artwork
    layout/         App-level layout wrappers
    navigation/     Navigators
  constants/        Colors, typography and brand details
  features/
    home/           Home screen
    splash/         Animated launch screen
  hooks/            Shared hooks
```

## License

MIT
