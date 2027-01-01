import type { Category } from "@/types/data";
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useId } from "react";
import {
  Keyboard,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

// Each picker gets its own return value, including nested parent creation.
// Keep this hook in the picker: the modal's children unmount when it closes.
export const categoryResultKey = (picker: string) =>
  ["created-category", picker] as const;

export function useAddCategory(
  onClose: () => void,
  onCreated: (id: string, name: string) => void,
  search: string,
) {
  const router = useRouter();
  const client = useQueryClient();
  const picker = useId();
  useFocusEffect(
    useCallback(() => {
      const queryKey = categoryResultKey(picker);
      const created = client.getQueryData<Category>(queryKey);
      if (!created) return;
      client.removeQueries({ queryKey, exact: true });
      onCreated(created.id, created.name);
    }, [client, picker, onCreated]),
  );

  return () => {
    Keyboard.dismiss();
    onClose();
    router.push({
      pathname: "/category/form",
      params: { picker, initialName: search.trim() },
    });
  };
}

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  handleAddCategory: () => void;
  parent?: boolean;
}

export function CategorySearchRow({
  value,
  onChangeText,
  handleAddCategory,
  parent,
}: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { marginBottom: parent ? 16 : 12 }]}>
      <TextInput
        style={[
          styles.search,
          { backgroundColor: colors.surfaceLight, color: colors.text },
          parent && { borderWidth: 1, borderColor: colors.border },
        ]}
        placeholder="Search categories..."
        placeholderTextColor={colors.textMuted}
        value={value}
        onChangeText={onChangeText}
        autoFocus
      />
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={parent ? "Add parent category" : "Add category"}
        style={[styles.add, { backgroundColor: colors.accent }]}
        onPress={handleAddCategory}
      >
        <Ionicons name="add" size={24} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  search: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
  },
  add: {
    width: 44,
    height: 44,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
});
