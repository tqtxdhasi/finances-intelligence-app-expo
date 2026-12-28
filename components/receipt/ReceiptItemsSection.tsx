// components/receipt/ReceiptItemsSection.tsx
import type { FormReceiptItem } from "@/types/receipt";
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import ReceiptItemCard from "../add/ReceiptItemCard";

interface Props {
  items: FormReceiptItem[]; // Use the same type as the add screen
  isEditing: boolean; // controls whether the "Add Item" button is visible
  currency: string;
  onUpdateItem: (id: string, updates: Partial<FormReceiptItem>) => void;
  onAddItem: () => void;
  onRemoveItem: (id: string) => void;
}

export const ReceiptItemsSection: React.FC<Props> = ({
  items,
  isEditing,
  currency,
  onUpdateItem,
  onAddItem,
  onRemoveItem,
}) => {
  const { colors, styles: themeStyles } = useTheme();
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedItemId(expandedItemId === id ? null : id);
  };

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 12,
        padding: 16,
        marginBottom: 24,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <Text style={[themeStyles.title, { fontSize: 18 }]}>Items *</Text>
        {isEditing && (
          <TouchableOpacity
            style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            onPress={onAddItem}
          >
            <Ionicons name="add-circle" size={24} color={colors.accent} />
            <Text style={{ color: colors.accent, fontSize: 14 }}>Add Item</Text>
          </TouchableOpacity>
        )}
      </View>

      {items.map((item) => (
        <ReceiptItemCard
          key={item.id}
          item={item}
          onUpdate={(updates) => onUpdateItem(item.id, updates)}
          onRemove={() => onRemoveItem(item.id)}
          currency={currency}
          isExpanded={expandedItemId === item.id}
          onToggleExpand={() => toggleExpand(item.id)}
        />
      ))}
    </View>
  );
};
