import { useGetSavedLodgesQuery } from "@/api/lodges.api";
import { useAppSelector } from "@/store/hooks";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

const TopBar = () => {
  const { user } = useAppSelector((state) => state.auth);
  const firstName = user?.fullName ? user.fullName.split(" ")[0] : "Guest";

  // Query saved lodges to get count
  const { data: savedLodgesData } = useGetSavedLodgesQuery({
    page: 1,
    pageSize: 1,
  });
  const savedLodgesCount =
    savedLodgesData?.total ?? savedLodgesData?.items?.length ?? 0;

  const router = useRouter();

  return (
    <View style={styles.container}>
      <Pressable
        style={styles.leftItems}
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
            style={{
              fontSize: 16,
              fontFamily: "Atkinson-Bold",
            }}
          >
            Hi, {firstName}
          </Text>
          <Text
            style={{
              fontSize: 14,
              color: "gray",
              fontFamily: "Atkinson-Regular",
            }}
          >
            Let's rent a Lodge today!
          </Text>
        </View>
      </Pressable>
      <Pressable
        style={styles.rightItems}
        onPress={() => router.push("/saved-lodges/index")}
      >
        <View
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View style={styles.cartItemsNumber}>
            <Text style={styles.cartItemsNumberText}>{savedLodgesCount}</Text>
          </View>
        </View>
        <Image
          source={require("../../assets/img/redeem.svg")}
          style={{ width: 24, height: 24 }}
        />
      </Pressable>
    </View>
  );
};

export default TopBar;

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
