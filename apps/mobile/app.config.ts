import type { ExpoConfig } from 'expo/config'

// App Android de Sifel (decisiones 0037 y 0049): la demo y la cuenta del
// consultorio en la misma app. Las variables EXPO_PUBLIC_* las pone EAS según
// el perfil (eas.json).
const config: ExpoConfig = {
  name: 'Sifel',
  slug: 'sifel',
  scheme: 'sifel',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icono.png',
  userInterfaceStyle: 'light',
  backgroundColor: '#f7f6f3',
  android: {
    // Permanente: Play no deja cambiarlo después de la primera subida.
    package: 'com.chrisreactdev.sifel',
    adaptiveIcon: {
      // El ícono "maskable" de la web: el diente queda dentro de la zona segura.
      foregroundImage: './assets/icono.png',
      backgroundColor: '#111111',
    },
    predictiveBackGestureEnabled: false,
    // La app solo usa internet. Expo agrega estos por defecto; sin ellos, la
    // ficha de Play no pide permisos y "Seguridad de los datos" es más simple.
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.VIBRATE',
    ],
  },
  plugins: [
    'expo-router',
    'expo-font',
    [
      'expo-splash-screen',
      { image: './assets/icono.png', imageWidth: 200, backgroundColor: '#111111' },
    ],
    // Cámara y galería para radiografías y comprobantes (0043). Sin micrófono:
    // no se graban videos, y así Play no pide declararlo.
    [
      'expo-image-picker',
      {
        cameraPermission: 'Para sacar fotos de radiografías y comprobantes de pago.',
        microphonePermission: false,
      },
    ],
  ],
  experiments: { typedRoutes: true },
  // El proyecto de expo.dev donde EAS compila (play-store.md, paso 1).
  owner: 'xchrist',
  extra: { eas: { projectId: '55f74c2e-8988-4590-9cde-47699de45d09' } },
}

export default config
