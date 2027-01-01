import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";

type Props = {
  receiptUri: string;
  shownLabels: Set<string>;
  bottom: number | null;
  color: string;
  onPress: () => void;
};

export default function ReceiptPreviewButton({ receiptUri, shownLabels, bottom, color, onPress }: Props) {
  const [opacity] = useState(() => new Animated.Value(0));
  const [label] = useState(() => new Animated.Value(0));
  const lastBottom = useRef(16);
  const visible = bottom !== null;

  useEffect(() => {
    if (bottom !== null) lastBottom.current = bottom;
  }, [bottom]);

  useEffect(() => {
    const showLabel = visible && !shownLabels.has(receiptUri);
    if (visible) {
      label.setValue(showLabel ? 1 : 0);
      shownLabels.add(receiptUri);
    }
    const fade = Animated.timing(opacity, {
      toValue: visible ? 1 : 0,
      duration: 180,
      useNativeDriver: false, // Width and opacity share this animated view.
    });
    const animation = showLabel
      ? Animated.sequence([
          fade,
          Animated.delay(1400),
          Animated.timing(label, { toValue: 0, duration: 280, useNativeDriver: false }),
        ])
      : fade;
    animation.start();
    return () => animation.stop();
  }, [visible, label, opacity, receiptUri, shownLabels]);

  return (
    <Animated.View
      pointerEvents={visible ? "auto" : "none"}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? "auto" : "no-hide-descendants"}
      style={[styles.button, {
        bottom: bottom ?? lastBottom.current,
        backgroundColor: color,
        opacity,
        width: label.interpolate({ inputRange: [0, 1], outputRange: [48, 146] }),
      }]}
    >
      <Pressable accessibilityRole="button" accessibilityLabel="View receipt"
        disabled={!visible} onPress={onPress} style={styles.touch}>
        <Animated.View style={[styles.caption, { opacity: label }]}>
          <Text numberOfLines={1} style={styles.text}>Quick view</Text>
        </Animated.View>
        <View style={styles.icon}><Ionicons name="eye-outline" size={24} color="#fff" /></View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: { position: "absolute", right: 20, height: 48, borderRadius: 24, overflow: "hidden" },
  touch: { flex: 1, alignItems: "flex-end", justifyContent: "center" },
  caption: { position: "absolute", right: 48, width: 90, alignItems: "center" },
  text: { color: "#fff", fontSize: 15, fontWeight: "600" },
  icon: { width: 48, alignItems: "center" },
});
