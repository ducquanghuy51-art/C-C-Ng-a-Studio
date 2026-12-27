import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ducquanghuy51.cocangua',
  appName: 'Cờ Cá Ngựa Studio',
  webDir: 'dist',
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#181411',
      showSpinner: false,
    },
  },
};

export default config;
