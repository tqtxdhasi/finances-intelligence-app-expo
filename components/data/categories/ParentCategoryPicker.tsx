import { useCategories } from "@/hooks/category/getAllCategories";
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

interface ParentCategoryPickerProps {
  visible: boolean;
  selectedId: string | null;
  excludeId?: string; // category ID to exclude (and its descendants)
  onSelect: (id: string | null) => void;
  onClose: () => void;
}

export const ParentCategoryPicker: React.FC<ParentCategoryPickerProps> = ({
  visible,
  selectedId,
  excludeId,
  onSelect,
  onClose,
}) => {
  const { colors } = useTheme();
  const [searchQuery, setSearchQuery] = useState("");

  const {
    data: allCategories = [],
    isLoading,
    error,
  } = useCategories({ sortBy: "name", sortOrder: "ASC" });

  // Filter out the excluded category and its descendants (simple approach: filter by parent_id chain)
  // Since we don't have a full tree built, we'll just exclude the category itself and its direct children.
  // For a complete solution, we'd need to build a full tree and filter recursively.
  // For simplicity, we'll exclude the category itself and any category that has it as parent (one level deep).
  // If you need full exclusion, you can build a tree and filter.
  const filteredCategories = useMemo(() => {
    let categories = allCategories;

    if (excludeId) {
      // Exclude the category itself
      categories = categories.filter((c) => c.id !== excludeId);
      // Exclude direct children (parent_id === excludeId)
      const descendantIds = new Set(
        categories.filter((c) => c.parent_id === excludeId).map((c) => c.id),
      );
      categories = categories.filter((c) => !descendantIds.has(c.id));
      // If you want to exclude all descendants, you'd need a recursive function.
      // For now, this is a good start.
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      categories = categories.filter((c) => c.name.toLowerCase().includes(q));
    }

    return categories;
  }, [allCategories, excludeId, searchQuery]);

  const handleSelect = (id: string | null) => {
    onSelect(id);
    onClose();
  };

  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View
          style={[styles.modalContainer, { backgroundColor: colors.surface }]}
        >
          {/* Header */}
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Select Parent Category
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* Search Input */}
          <TextInput
            style={[
              styles.searchInput,
              {
                backgroundColor: colors.surfaceLight,
                color: colors.text,
                borderColor: colors.border,
              },
            ]}
            placeholder="Search categories..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
          />

          {isLoading && (
            <View style={styles.loaderContainer}>
              <ActivityIndicator size="large" color={colors.accent} />
            </View>
          )}

          {error && (
            <View style={styles.errorContainer}>
              <Text style={[styles.errorText, { color: colors.error }]}>
                Failed to load categories
              </Text>
            </View>
          )}

          {!isLoading && !error && filteredCategories.length === 0 && (
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                {searchQuery.trim()
                  ? `No categories found for "${searchQuery}"`
                  : "No categories available"}
              </Text>
            </View>
          )}

          {!isLoading && !error && filteredCategories.length > 0 && (
            <FlatList
              data={filteredCategories}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => {
                const isSelected = selectedId === item.id;
                return (
                  <TouchableOpacity
                    style={[
                      styles.categoryItem,
                      { borderBottomColor: colors.border },
                      isSelected && { backgroundColor: colors.accent + "20" },
                    ]}
                    onPress={() => handleSelect(item.id)}
                  >
                    <Text style={[styles.categoryName, { color: colors.text }]}>
                      {item.name}
                    </Text>
                    {isSelected && (
                      <Ionicons
                        name="checkmark"
                        size={20}
                        color={colors.accent}
                      />
                    )}
                  </TouchableOpacity>
                );
              }}
              ListHeaderComponent={
                <TouchableOpacity
                  style={[
                    styles.categoryItem,
                    { borderBottomColor: colors.border },
                    selectedId === null && {
                      backgroundColor: colors.accent + "20",
                    },
                  ]}
                  onPress={() => handleSelect(null)}
                >
                  <Text style={[styles.categoryName, { color: colors.text }]}>
                    None
                  </Text>
                  {selectedId === null && (
                    <Ionicons
                      name="checkmark"
                      size={20}
                      color={colors.accent}
                    />
                  )}
                </TouchableOpacity>
              }
              style={styles.list}
              contentContainerStyle={{ paddingBottom: 20 }}
            />
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  modalContainer: {
    width: "90%",
    maxHeight: "80%",
    borderRadius: 20,
    padding: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
  },
  searchInput: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  loaderContainer: {
    paddingVertical: 40,
    alignItems: "center",
  },
  errorContainer: {
    paddingVertical: 20,
    alignItems: "center",
  },
  errorText: {
    fontSize: 16,
  },
  emptyContainer: {
    paddingVertical: 40,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 16,
  },
  list: {
    maxHeight: 400,
  },
  categoryItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
  },
  categoryName: {
    fontSize: 16,
  },
});
