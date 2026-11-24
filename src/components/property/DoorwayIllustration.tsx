import { MaterialIcons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";

/** Decorative doorway, key and plant; intentionally not a property photograph. */
export function DoorwayIllustration({ small = false }: { small?: boolean }) {
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[styles.canvas, small && styles.small]}
    >
      <View style={styles.halo} />
      <View style={styles.orbit} />
      <View style={styles.arch}>
        <View style={styles.door}>
          <View style={styles.inset} />
          <View style={styles.handle} />
        </View>
      </View>
      <View style={styles.step} />
      <View style={styles.stem} />
      <View style={[styles.leaf, styles.leafLeft]} />
      <View style={[styles.leaf, styles.leafRight]} />
      <View style={[styles.leaf, styles.leafTop]} />
      <View style={styles.pot} />
      <View style={styles.key}>
        <MaterialIcons name="vpn-key" size={25} color="#F8F1E5" />
      </View>
      <View style={styles.spark}>
        <MaterialIcons name="auto-awesome" size={17} color="#E8B394" />
      </View>
      <View style={styles.ground} />
    </View>
  );
}
const styles = StyleSheet.create({
  canvas: { width: 156, height: 172 },
  small: { transform: [{ scale: 0.85 }], marginVertical: -12 },
  halo: {
    position: "absolute",
    width: 128,
    height: 128,
    borderRadius: 64,
    backgroundColor: "#314D3E",
    left: 14,
    top: 18,
  },
  orbit: {
    position: "absolute",
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 1,
    borderColor: "#52705B",
    borderStyle: "dashed",
    left: 3,
    top: 6,
  },
  arch: {
    position: "absolute",
    width: 80,
    height: 132,
    left: 40,
    top: 22,
    borderTopLeftRadius: 44,
    borderTopRightRadius: 44,
    backgroundColor: "#E7D9BF",
    padding: 8,
  },
  door: {
    flex: 1,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    backgroundColor: "#BD7252",
    padding: 9,
    paddingTop: 25,
  },
  inset: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#E1A181",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  handle: {
    position: "absolute",
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#F6E9C9",
    right: 13,
    top: 70,
  },
  step: {
    position: "absolute",
    width: 94,
    height: 6,
    backgroundColor: "#E7D9BF",
    left: 33,
    bottom: 12,
    borderRadius: 3,
  },
  stem: {
    position: "absolute",
    width: 2,
    height: 50,
    backgroundColor: "#A9BA9E",
    left: 24,
    bottom: 27,
  },
  leaf: {
    position: "absolute",
    width: 21,
    height: 12,
    borderTopLeftRadius: 20,
    borderBottomRightRadius: 20,
    backgroundColor: "#A5B993",
  },
  leafLeft: { left: 4, bottom: 51, transform: [{ rotate: "32deg" }] },
  leafRight: { left: 24, bottom: 63, transform: [{ rotate: "-35deg" }] },
  leafTop: { left: 11, bottom: 76, transform: [{ rotate: "65deg" }] },
  pot: {
    position: "absolute",
    width: 27,
    height: 25,
    borderBottomLeftRadius: 7,
    borderBottomRightRadius: 7,
    backgroundColor: "#CF936F",
    left: 12,
    bottom: 13,
  },
  key: {
    position: "absolute",
    right: 0,
    top: 70,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#455F4E",
    borderWidth: 1,
    borderColor: "#809581",
    transform: [{ rotate: "-30deg" }],
  },
  spark: { position: "absolute", top: 12, left: 7 },
  ground: {
    position: "absolute",
    height: 1,
    backgroundColor: "#809581",
    width: 143,
    left: 6,
    bottom: 9,
  },
});
