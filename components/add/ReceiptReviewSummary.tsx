import { Text, TextInput, TouchableOpacity, View } from "react-native";
import { useTheme } from "@/utils/theme";
import type { ReceiptFill } from "./ReceiptTextPreview";

export default function ReceiptReviewSummary({
  review,
  setReview,
  problem,
  date,
}: {
  review: ReceiptFill;
  setReview: (value: ReceiptFill) => void;
  problem: string;
  date: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        padding: 16,
        borderRadius: 12,
        marginBottom: 16,
        gap: 8,
      }}
    >
      <Text style={{ color: colors.text, fontWeight: "600" }}>
        Printed total (PLN)
      </Text>
      <TextInput
        accessibilityLabel="Printed total in PLN"
        value={review.total}
        onChangeText={(total) => setReview({ ...review, total })}
        keyboardType="decimal-pad"
        placeholder="Enter printed total"
        placeholderTextColor={colors.textMuted}
        style={{
          backgroundColor: colors.surfaceLight,
          color: colors.text,
          padding: 10,
          borderRadius: 8,
        }}
      />
      <Text style={{ color: problem ? colors.error : colors.accent }}>
        {problem || "Items match the printed total"}
      </Text>
      {review.warnings.length > 0 && (
        <Text style={{ color: colors.textSecondary }}>
          Check scan · {review.warnings.join(" · ")}
        </Text>
      )}
      {!review.date && !date && (
        <Text style={{ color: colors.error }}>
          Select the purchase date below.
        </Text>
      )}
      {review.adjustments.length > 0 && (
        <Text style={{ color: colors.textSecondary }}>
          Enter each discount on its item below. Mark it handled once included
          or verified as a scan error.
        </Text>
      )}
      {review.adjustments.map((label, i) => (
        <View key={i}>
          <Text style={{ color: colors.text }}>{label}</Text>
          <TouchableOpacity
            onPress={() =>
              setReview({
                ...review,
                adjustments: review.adjustments.filter((_, j) => j !== i),
              })
            }
          >
            <Text style={{ color: colors.accent, paddingVertical: 10 }}>
              Mark handled
            </Text>
          </TouchableOpacity>
        </View>
      ))}
    </View>
  );
}
