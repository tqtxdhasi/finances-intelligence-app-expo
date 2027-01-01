// app/category/form.tsx (corrected)

import { categoryResultKey } from "@/components/data/categories/CategorySearchRow";
import { useQueryClient } from "@tanstack/react-query";
import { ParentCategoryPicker } from "@/components/data/categories/ParentCategoryPicker";
import { createCategory } from "@/hooks/category/createCategory";
import {
  useCategories,
  CATEGORIES_QUERY_KEY,
} from "@/hooks/category/getAllCategories";
import { useCategoryById } from "@/hooks/category/getCategoryById";
import { updateCategoryById } from "@/hooks/category/updateCategoryById";
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export default function CategoryFormScreen() {
  const router = useRouter();
  const { colors, styles: themeStyles } = useTheme();
  const client = useQueryClient();
  const { id, picker, initialName } = useLocalSearchParams<{
    id?: string;
    picker?: string;
    initialName?: string;
  }>();
  const isEditing = !!id;

  // ✅ ALL hooks must be called unconditionally (no early returns before them)
  const { data: existingCategory, isLoading: loadingCategory } =
    useCategoryById(id);
  const { data: allCategories = [] } = useCategories({
    sortBy: "name",
    sortOrder: "ASC",
  });

  const [draftName, setName] = useState(initialName);
  const [draftParent, setParentId] = useState<string | null>();
  const name = draftName ?? existingCategory?.name ?? "";
  const parentId =
    draftParent === undefined
      ? (existingCategory?.parent_id ?? null)
      : draftParent;
  const [saving, setSaving] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);

  if (isEditing && loadingCategory) {
    return (
      <View style={[themeStyles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  const selectedParent = allCategories.find((c) => c.id === parentId);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert("Error", "Category name is required");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        parentId: parentId || undefined,
      };

      if (isEditing) {
        await updateCategoryById(id!, payload);
        Alert.alert("Success", "Category updated");
      } else {
        const created = await createCategory(payload);
        if (picker) client.setQueryData(categoryResultKey(picker), created);
        else Alert.alert("Success", "Category created");
      }
      void client.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEY });
      router.back();
    } catch (error: any) {
      Alert.alert("Error", error.message || "Failed to save category");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[themeStyles.container, styles.container]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[themeStyles.title, styles.title]}>
          {isEditing ? "Edit Category" : "New Category"}
        </Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Form */}
      <View style={styles.form}>
        <Text style={[styles.label, { color: colors.text }]}>Name *</Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.surfaceLight, color: colors.text },
          ]}
          placeholder="Enter category name"
          placeholderTextColor={colors.textMuted}
          value={name}
          onChangeText={setName}
        />

        <Text style={[styles.label, { color: colors.text }]}>
          Parent Category
        </Text>
        <TouchableOpacity
          style={[
            styles.selectButton,
            {
              backgroundColor: colors.surfaceLight,
              borderColor: colors.border,
            },
          ]}
          onPress={() => setPickerVisible(true)}
        >
          <Text
            style={[
              styles.selectButtonText,
              { color: selectedParent ? colors.text : colors.textMuted },
            ]}
          >
            {selectedParent ? selectedParent.name : "None"}
          </Text>
          <Ionicons
            name="chevron-down"
            size={20}
            color={colors.textSecondary}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.saveButton, { backgroundColor: colors.accent }]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={colors.text} />
          ) : (
            <Text style={[styles.saveButtonText, { color: colors.text }]}>
              {isEditing ? "Update" : "Create"}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Parent Category Picker */}
      <ParentCategoryPicker
        visible={pickerVisible}
        selectedId={parentId}
        excludeId={isEditing ? id : undefined}
        onSelect={(id) => {
          setParentId(id);
          setPickerVisible(false);
        }}
        onClose={() => setPickerVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
  },
  backButton: { padding: 8, marginLeft: -8 },
  title: { fontSize: 24, fontWeight: "bold" },
  form: { marginTop: 24 },
  label: { fontSize: 16, marginBottom: 8, fontWeight: "500" },
  input: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 20,
  },
  selectButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    marginBottom: 20,
  },
  selectButtonText: { fontSize: 16 },
  saveButton: {
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 12,
  },
  saveButtonText: { fontSize: 16, fontWeight: "bold" },
});
