import { useWindowDimensions } from "react-native";
import Toast, { BaseToast, type ToastConfig } from "react-native-toast-message";
import { useTheme } from "@/contexts/ThemeContext";
import { typography } from "@/constants/theme";

/** The library's fixed 340px default overflows phones narrower than that. */
export function AppToast() {
  const { width } = useWindowDimensions();
  const { theme } = useTheme();
  const render: ToastConfig[string] = (props) => (
    <BaseToast
      {...props}
      style={{
        width: Math.min(420, width - 32),
        height: "auto",
        minHeight: 64,
        paddingVertical: 12,
        backgroundColor: theme.surface,
        borderLeftColor:
          props.type === "error"
            ? theme.error
            : props.type === "success"
              ? theme.success
              : theme.accent,
        borderRadius: 14,
      }}
      contentContainerStyle={{ paddingHorizontal: 16 }}
      text1Style={{
        fontFamily: typography.fonts.semiBold,
        fontSize: 13,
        color: theme.text,
      }}
      text2Style={{
        fontFamily: typography.fonts.regular,
        fontSize: 12,
        color: theme.textSecondary,
        lineHeight: 18,
      }}
      text1NumberOfLines={2}
      text2NumberOfLines={3}
    />
  );
  return <Toast config={{ success: render, error: render, info: render }} />;
}
