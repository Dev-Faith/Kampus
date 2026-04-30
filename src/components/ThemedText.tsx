import React from "react";
import { Text, TextProps } from "react-native";

interface ThemedTextProps extends TextProps {
  weight?: "regular" | "medium" | "semibold" | "bold";
}

const fontFamilyMap = {
  regular: "Atkinson-Regular",
  medium: "Atkinson-Regular",
  semibold: "Atkinson-Bold",
  bold: "Atkinson-Bold",
};

const ThemedText = ({
  style,
  weight = "regular",
  ...props
}: ThemedTextProps) => {
  const fontFamily = fontFamilyMap[weight];

  return (
    <Text
      style={[
        {
          fontFamily,
        },
        style,
      ]}
      {...props}
    />
  );
};

export default ThemedText;
