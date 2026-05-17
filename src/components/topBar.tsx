import { useGetNotificationsQuery } from "@/api/notifications.api";
import { useTheme } from "@/contexts/ThemeContext";
import { useAppSelector } from "@/store/hooks";
import { MaterialIcons } from "@expo/vector-icons";
import { skipToken } from "@reduxjs/toolkit/query";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

const TopBar = () => {
  const { user } = useAppSelector((state: any) => state.auth);
  const isSessionRestored = useAppSelector(
    (state) => state.auth.isSessionRestored,
  );
  const accessToken = useAppSelector((state) => state.auth.accessToken);
  const { theme } = useTheme();
  const firstName = user?.fullName ? user.fullName.split(" ")[0] : "Guest";
  const dynamicStyles = useMemo(() => createDynamicStyles(theme), [theme]);

  // Fetch notifications from API
  const { data: notificationsData } = useGetNotificationsQuery(
    isSessionRestored && !!accessToken ? undefined : skipToken,
  );
  const notificationCount = notificationsData?.unreadCount ?? 0;

  const router = useRouter();

  return (
    <View style={[styles.container, dynamicStyles.container]}>
      <Pressable
        style={[styles.leftItems, dynamicStyles.leftItems]}
        onPress={() => router.push("/profile")}
      >
        <Image
          source={
            user?.profilePicture
              ? { uri: user.profilePicture }
              : require("../../assets/img/passport.png")
          }
          style={styles.image}
        />
        <View style={styles.textContainer}>
          <Text
            style={[
              {
                fontSize: 16,
                fontFamily: "Atkinson-Bold",
              },
              dynamicStyles.greeting,
            ]}
          >
            Hi, {firstName}
          </Text>
          <Text
            style={[
              {
                fontSize: 14,
                fontFamily: "Atkinson-Regular",
              },
              dynamicStyles.tagline,
            ]}
          >
            Let's rent a Lodge today!
          </Text>
        </View>
      </Pressable>
      <Pressable
        style={[styles.rightItems, dynamicStyles.rightItems]}
        onPress={() => router.push("/notifications")}
      >
        <View
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {notificationCount > 0 ? (
            <View
              style={[styles.cartItemsNumber, dynamicStyles.cartItemsNumber]}
            >
              <Text style={styles.cartItemsNumberText}>
                {notificationCount}
              </Text>
            </View>
          ) : null}
        </View>
        <MaterialIcons name="notifications-none" size={24} color={theme.text} />
      </Pressable>
    </View>
  );
};

export default TopBar;

const createDynamicStyles = (theme: any) =>
  StyleSheet.create({
    container: {
      backgroundColor: theme.background,
    },
    leftItems: {
      // backgroundColor: theme.surface,
    },
    rightItems: {
      backgroundColor: theme.surfaceBackground,
    },
    greeting: {
      color: theme.text,
    },
    tagline: {
      color: theme.textSecondary,
    },
    cartItemsNumber: {
      backgroundColor: theme.badge,
    },
  });

const styles = StyleSheet.create({
  container: {
    display: "flex",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  image: {
    width: 40,
    height: 40,
    borderRadius: 100,
  },
  textContainer: {
    display: "flex",
    flexDirection: "column",
  },
  leftItems: {
    display: "flex",
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
  },

  rightItems: {
    display: "flex",
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    backgroundColor: "white",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 100,
  },
  cartItemsNumber: {
    fontSize: 16,
    backgroundColor: "black",
    color: "white",
    borderRadius: 100,
    width: 24,
    height: 24,
    textAlign: "center",
    display: "flex",
    fontFamily: "Atkinson-Bold",
  },
  cartItemsNumberText: {
    color: "white",
    fontSize: 16,
    fontFamily: "Atkinson-Bold",
    textAlign: "center",
    lineHeight: 26,
  },
});
