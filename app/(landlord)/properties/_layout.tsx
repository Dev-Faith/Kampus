import { useTheme } from "@/contexts/ThemeContext";
import { Stack } from "expo-router";

export default function PropertiesLayout() {
  const { theme } = useTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerStyle: {
          backgroundColor: theme.surface,
        },
        headerTintColor: theme.text,
        headerTitleStyle: {
          fontFamily: "Atkinson-Bold",
          fontSize: 18,
        },
        headerBackTitle: "Back",
        contentStyle: {
          backgroundColor: theme.background,
        },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: "My Properties",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="create"
        options={{
          title: "Create Property",
        }}
      />
      <Stack.Screen
        name="[id]"
        options={{
          title: "Edit Property",
        }}
      />
    </Stack>
  );
}
