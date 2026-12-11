import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.zambstore.launcher',
  appName: 'ZambStore',
  webDir: '../store-ui/dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
