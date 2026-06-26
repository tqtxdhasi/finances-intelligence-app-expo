// components/data/categories/CategoryModal.tsx
import { executeQuery } from "@/hooks/executeQuery";
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router"; // <-- added import
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";

interface Category {
  id: string;
  name: string;
  parent_id?: string;
  level?: number;
}

interface CategoryModalProps {
  visible: boolean;
  selectedCategoryId: string | null;
  onSelectCategory: (categoryId: string, category: string) => void;
  onClose: () => void;
}

export default function CategoryModal({
  visible,
  selectedCategoryId,
  onSelectCategory,
  onClose,
}: CategoryModalProps) {
  const { colors } = useTheme();
  const router = useRouter(); // <-- hook
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!visible) {
      setSearchQuery("");
      return;
    }

    const fetchCategories = async () => {
      setLoading(true);
      try {
        const query = `
          SELECT id, name, parent_id, level
          FROM categories
          ORDER BY level ASC, name ASC
        `;
        const result = await executeQuery(query, []);
        setCategories(result as Category[]);
      } catch (error) {
        console.error("Failed to fetch categories:", error);
        setCategories([]);
      } finally {
        setLoading(false);
      }
    };

    fetchCategories();
  }, [visible]);

  const filteredCategories =
    searchQuery.trim() === ""
      ? categories
      : categories.filter((cat) =>
          cat.name.toLowerCase().includes(searchQuery.toLowerCase()),
        );

  const renderItem = ({ item }: { item: Category }) => {
    const isSelected = selectedCategoryId === item.id;
    const indent = (item.level || 0) * 16;

    return (
      <TouchableOpacity
        style={[
          styles.modalItem,
          { borderBottomColor: colors.border, paddingLeft: 12 + indent },
          isSelected && { backgroundColor: colors.accent + "20" },
        ]}
        onPress={() => onSelectCategory(item.id, item.name)}
      >
        <Text style={[styles.modalItemText, { color: colors.text }]}>
          {item.name}
        </Text>
        {isSelected && (
          <Ionicons name="checkmark" size={20} color={colors.accent} />
        )}
      </TouchableOpacity>
    );
  };

  // Navigation handler
  const handleAddCategory = () => {
    onClose(); // close the modal first
    router.push("/category/create");
  };

  const showEmptyState =
    !loading && categories.length === 0 && searchQuery.trim() === "";
  const showNoResults =
    !loading && filteredCategories.length === 0 && searchQuery.trim() !== "";

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={onClose}
        >
          <TouchableWithoutFeedback>
            <View
              style={[
                styles.modalContainer,
                { backgroundColor: colors.surface },
              ]}
            >
              {/* Header – keeps close button on the right */}
              <View style={styles.modalHeader}>
                <View style={styles.modalTitleContainer}>
                  {!showEmptyState && (
                    <Text style={[styles.modalTitle, { color: colors.text }]}>
                      Select Category
                    </Text>
                  )}
                </View>
                <TouchableOpacity onPress={onClose}>
                  <Ionicons name="close" size={24} color={colors.text} />
                </TouchableOpacity>
              </View>

              {!showEmptyState && (
                <TextInput
                  style={[
                    styles.modalSearch,
                    {
                      backgroundColor: colors.surfaceLight,
                      color: colors.text,
                    },
                  ]}
                  placeholder="Search categories..."
                  placeholderTextColor={colors.textMuted}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  autoFocus
                />
              )}

              {loading && (
                <View style={styles.loaderContainer}>
                  <ActivityIndicator size="large" color={colors.accent} />
                </View>
              )}

              {showEmptyState && (
                <View style={styles.emptyContainer}>
                  <Ionicons
                    name="list-outline"
                    size={60}
                    color={colors.textMuted}
                  />
                  <Text style={[styles.emptyTitle, { color: colors.text }]}>
                    No categories yet
                  </Text>
                  <Text
                    style={[
                      styles.emptySubtitle,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Add a category to organize your products and transactions.
                  </Text>
                  <TouchableOpacity
                    style={[
                      styles.addButton,
                      { backgroundColor: colors.accent },
                    ]}
                    onPress={handleAddCategory}
                  >
                    <Text style={[styles.addButtonText, { color: "#fff" }]}>
                      + Add Category
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {showNoResults && (
                <View style={styles.emptyContainer}>
                  <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                    No matching categories for "{searchQuery}"
                  </Text>
                </View>
              )}

              {!loading && !showEmptyState && !showNoResults && (
                <FlatList
                  data={filteredCategories}
                  keyExtractor={(item) => item.id}
                  keyboardShouldPersistTaps="handled"
                  renderItem={renderItem}
                  style={styles.modalList}
                  contentContainerStyle={{ paddingBottom: 20 }}
                />
              )}
            </View>
          </TouchableWithoutFeedback>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  modalContainer: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 30,
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitleContainer: {
    flex: 1,
  },
  modalTitle: { fontSize: 18, fontWeight: "bold" },
  modalSearch: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    marginBottom: 12,
  },
  modalList: { maxHeight: 400 },
  modalItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  modalItemText: { fontSize: 16 },
  loaderContainer: {
    paddingVertical: 40,
    alignItems: "center",
  },
  emptyContainer: {
    alignItems: "center",
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 12,
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: "center",
    marginHorizontal: 20,
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 16,
    textAlign: "center",
    marginVertical: 20,
  },
  addButton: {
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  addButtonText: {
    fontSize: 16,
    fontWeight: "bold",
  },
});
