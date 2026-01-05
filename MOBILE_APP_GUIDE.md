# MoodMelody AI - Mobile App Guide

Your web app has been successfully converted to a mobile application using Capacitor! 🎉

## 📱 What's Been Done

- ✅ Installed Capacitor framework
- ✅ Added Android platform
- ✅ Added iOS platform  
- ✅ Configured app settings
- ✅ Added build scripts

## 🚀 How to Build & Run

### For Android:

1. **Install Android Studio** (if not already installed)
   - Download from: https://developer.android.com/studio
   - Install Android SDK and create a virtual device (AVD)

2. **Open Android Project**
   ```bash
   npm run android
   ```
   This will build your app and open Android Studio.

3. **Run on Device/Emulator**
   - In Android Studio, click the green "Run" button
   - Select your physical device or emulator

### For iOS (Mac only):

1. **Install Xcode** (if not already installed)
   - Download from Mac App Store
   - Install command line tools

2. **Open iOS Project**
   ```bash
   npm run ios
   ```
   This will build your app and open Xcode.

3. **Run on Simulator/Device**
   - In Xcode, select a simulator or connected iPhone
   - Click the play button to run

## 🔧 Development Workflow

### Make Changes to Your App:

1. Edit your React code as usual (`App.jsx`, etc.)
2. Run one of these commands:

```bash
# Sync changes to both platforms
npm run sync

# Or build and open specific platform
npm run android
npm run ios
```

### Testing on Real Device:

**Android:**
1. Enable Developer Mode on your phone
2. Enable USB Debugging
3. Connect via USB
4. Select your device in Android Studio

**iOS:**
1. Connect iPhone via USB
2. Trust the computer on your device
3. Select your device in Xcode
4. May need Apple Developer account ($99/year) for physical device testing

## 📝 Important Files

- `capacitor.config.json` - App configuration (name, ID, settings)
- `android/` - Native Android project
- `ios/` - Native iOS project
- `dist/` - Built web assets (auto-generated)

## 🎨 Next Steps

### 1. Add App Icons
Replace these files with your custom icons:
- Android: `android/app/src/main/res/mipmap-*/ic_launcher.png`
- iOS: `ios/App/App/Assets.xcassets/AppIcon.appiconset/`

### 2. Configure Splash Screen
Edit `capacitor.config.json` splash screen settings.

### 3. Add Permissions
Your app uses camera, so permissions are already configured:
- Android: `android/app/src/main/AndroidManifest.xml`
- iOS: `ios/App/App/Info.plist`

### 4. Test Features
Make sure to test:
- ✅ Camera access
- ✅ Audio playback
- ✅ Spotify integration
- ✅ Emotion detection

## 🌐 Environment Variables

Don't forget to set your Gemini API key:
1. Create `.env` file in root
2. Add: `GEMINI_API_KEY=your_api_key_here`
3. Rebuild: `npm run build`

## 📦 Publishing to Stores

### Google Play Store (Android):
1. Build release APK/AAB in Android Studio
2. Sign with your keystore
3. Upload to Google Play Console
4. Fill out app listing details
5. Submit for review

### Apple App Store (iOS):
1. Archive app in Xcode
2. Sign with distribution certificate
3. Upload to App Store Connect
4. Fill out app information
5. Submit for review

## 🔍 Troubleshooting

**Build fails?**
- Run `npm run build` first
- Check that `dist/` folder exists
- Make sure all dependencies are installed

**Camera not working on device?**
- Check permissions in device settings
- Verify manifest/plist permissions

**App crashes on startup?**
- Check Android Studio / Xcode console for errors
- Ensure all native dependencies are synced

## 💡 Useful Commands

```bash
npm run dev          # Run web version locally
npm run build        # Build web assets
npm run sync         # Sync to native platforms
npm run android      # Build & open Android
npm run ios          # Build & open iOS
npx cap sync         # Manual sync
npx cap open android # Open Android Studio
npx cap open ios     # Open Xcode
```

## 🎯 Performance Tips

1. **Optimize Images**: Use compressed icons
2. **Code Splitting**: Vite handles this automatically
3. **Lazy Loading**: Consider lazy loading heavy components
4. **Test on Real Devices**: Emulators may not reflect actual performance

## 📞 Support

- Capacitor Docs: https://capacitorjs.com/docs
- Android Docs: https://developer.android.com
- iOS Docs: https://developer.apple.com

---

**Your MoodMelody AI app is now ready for mobile! 🎵📱**
