import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.school.platform',
  appName: 'School',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
