import { Stack } from 'expo-router';

export default function DevicesLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Devices', headerLargeTitle: true }} />
      <Stack.Screen name="device/[id]" options={{ title: 'Device', headerBackTitle: 'Devices' }} />
    </Stack>
  );
}
