import React from "react";
import {
  Pressable,
  PressableProps,
  PressableStateCallbackType,
  StyleProp,
  ViewStyle,
} from "react-native";

interface MotionPressableProps extends Omit<PressableProps, "style"> {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
}

/** Shared tactile feedback for taps, with a lighter pressed state on touch. */
export const MotionPressable: React.FC<MotionPressableProps> = ({
  children,
  disabled,
  scaleTo = 0.975,
  style,
  ...props
}) => (
  <Pressable
    {...props}
    disabled={disabled}
    style={(state: PressableStateCallbackType) => [
      style,
      state.pressed && !disabled
        ? { opacity: 0.92, transform: [{ scale: scaleTo }] }
        : null,
    ]}
  >
    {children}
  </Pressable>
);

export default MotionPressable;
