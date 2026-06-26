// components/add/CategoryField.tsx
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import CategoryModal from "../data/categories/CategoryModal";

interface CategoryFieldProps {
  categoryId: string | null;
  categoryName: string;
  onCategorySelect: (id: string, name: string) => void;
  label?: string;
  placeholder?: string;
}

export default function CategoryField({
  categoryId,
  categoryName,
  onCategorySelect,
  label = "Category",
  placeholder = "Select a category",
}: CategoryFieldProps) {
  const { colors } = useTheme();
  const [modalVisible, setModalVisible] = useState(false);

  const handleSelect = (id: string, name: string) => {
    onCategorySelect(id, name);
    setModalVisible(false);
  };

  return (
    <>
      <View>
        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
          {label}
        </Text>
        <TouchableOpacity
          style={[styles.selector, { backgroundColor: colors.surfaceLight }]}
          onPress={() => setModalVisible(true)}
        >
          <Text style={[styles.selectorText, { color: colors.text }]}>
            {categoryName || placeholder}
          </Text>
          <Ionicons
            name="chevron-down"
            size={20}
            color={colors.textSecondary}
          />
        </TouchableOpacity>
      </View>

      <CategoryModal
        visible={modalVisible}
        selectedCategoryId={categoryId}
        onSelectCategory={handleSelect}
        onClose={() => setModalVisible(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  inputLabel: {
    fontSize: 14,
    marginBottom: 8,
    marginTop: 12,
  },
  selector: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  selectorText: {
    fontSize: 16,
  },
});
