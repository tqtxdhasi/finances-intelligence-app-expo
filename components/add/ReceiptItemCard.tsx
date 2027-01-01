// components/add/ReceiptItemCard.tsx
import type { FormReceiptItem } from "@/types/receipt";
import { useTheme } from "@/utils/theme";
import { changeUnit, comparisonPrice, lineGrosze, readyLine } from "@/vendor/receiptlab";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  LayoutAnimation,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import ItemNameModal from "./ReceiptItemNameModal";
import UnitModal from "./UnitModal";

interface Props {
  item: FormReceiptItem;
  onUpdate: (updates: Partial<FormReceiptItem>) => void;
  onRemove: () => void;
  currency: string;
  isExpanded: boolean;
  onToggleExpand: () => void;
}

export default function ReceiptItemCard({
  item,
  onUpdate,
  onRemove,
  currency,
  isExpanded,
  onToggleExpand,
}: Props) {
  const { colors, styles: themeStyles } = useTheme();
  const [unitModalVisible, setUnitModalVisible] = useState(false);
  const [itemNameModalVisible, setItemNameModalVisible] = useState(false);
  const sanitizePrice = (text: string) => {
    // Allow empty string
    if (text === "") return "";

    // Replace comma with dot (optional, if user uses comma as decimal)
    let cleaned = text.replace(/,/g, ".");

    // Allow only digits and a single dot
    cleaned = cleaned.replace(/[^0-9.]/g, "");

    // Ensure only one dot
    const dotIndex = cleaned.indexOf(".");
    if (dotIndex !== -1) {
      const beforeDot = cleaned.slice(0, dotIndex + 1);
      const afterDot = cleaned.slice(dotIndex + 1).replace(/\./g, "");
      cleaned = beforeDot + afterDot;
    }

    // Limit to two decimal places (optional)
    const parts = cleaned.split(".");
    if (parts.length === 2 && parts[1].length > 2) {
      cleaned = parts[0] + "." + parts[1].slice(0, 2);
    }
    return cleaned;
  };
  const net = lineGrosze(item);
  const rate = comparisonPrice(item);
  const handleToggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    onToggleExpand();
  };

  const handleSelectUnit = (unit: string) => {
    onUpdate(changeUnit(item, unit));
  };

  const handleSelectName = (name: string, productId?: string) => {
    const check = item.check?.split(" · ")
      .filter((reason) => reason !== "Confirm product" && reason !== "Check name")
      .join(" · ");
    onUpdate({ name, productId, suggestedProduct: undefined, check: check || undefined });
  };

  return (
    <View
      style={{
        backgroundColor: colors.surfaceLight,
        borderRadius: 8,
        marginBottom: 8,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          padding: 12,
        }}
      >
        <TouchableOpacity
          style={{ flex: 1, flexDirection: "row" }}
          onPress={handleToggle}
        >
          <View style={{ flexDirection: "column", gap: 4, flexShrink: 1 }}>
            {!!item.check && (
              <Text style={{ color: colors.error, fontWeight: "600" }}>
                {item.check}
              </Text>
            )}
            <Text
              style={{ fontSize: 16, fontWeight: "bold", color: colors.text }}
            >
              {item.name || "Unnamed Item"}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
              {item.quantity} {item.unit}
            </Text>
            <Text
              style={{ color: colors.accent, fontSize: 14, fontWeight: "bold" }}
            >
              {currency} {item.price ? parseFloat(item.price).toFixed(2) : "—"}
            </Text>
            {item.discount && net !== null ? (
              <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
                Discount {item.discount} · Paid {(net / 100).toFixed(2)}{" "}
                {currency}
              </Text>
            ) : null}
          </View>
        </TouchableOpacity>
        <View style={{ flexDirection: "row", gap: 18, alignItems: "center" }}>
          <TouchableOpacity onPress={onRemove}>
            <Ionicons name="trash-outline" size={24} color={colors.error} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleToggle}>
            <Ionicons
              name={isExpanded ? "chevron-up" : "chevron-down"}
              size={20}
              color={colors.text}
            />
          </TouchableOpacity>
        </View>
      </View>

      {isExpanded && (
        <View
          style={{
            padding: 12,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          <Text
            style={{
              fontSize: 14,
              color: colors.textSecondary,
              marginBottom: 8,
              marginTop: 12,
            }}
          >
            Item Name *
          </Text>
          {item.evidence && (
            <Text style={{ color: colors.textSecondary, marginBottom: 8 }}>
              Scan · {item.evidence}
            </Text>
          )}
          {item.discount !== undefined && (
            <TextInput
              accessibilityLabel="Correct product name"
              value={item.name}
              onChangeText={(name) => onUpdate({ name, productId: undefined })}
              style={{
                backgroundColor: colors.surface,
                color: colors.text,
                borderRadius: 8,
                padding: 12,
                marginBottom: 8,
              }}
            />
          )}
          {item.suggestedProduct && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
            <TouchableOpacity style={{ flex: 1 }}
              onPress={() => {
                const product = item.suggestedProduct;
                if (product) handleSelectName(product.name, product.id);
              }}
            >
              <Text style={{ color: colors.accent, paddingBottom: 10 }}>
                Use {item.suggestedProduct.name}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityLabel={`Reject ${item.suggestedProduct.name}`}
              onPress={() => {
                const rejectedProduct = item.suggestedProduct;
                if (!rejectedProduct) return;
                const check = item.check?.split(" · ")
                  .filter(reason => reason !== "Confirm product").join(" · ");
                onUpdate({ rejectedProduct, suggestedProduct: undefined, check: check || undefined });
              }}
            >
              <Text style={{ color: colors.textSecondary, paddingBottom: 10 }}>Reject</Text>
            </TouchableOpacity>
            </View>
          )}
          {item.suggestion && item.suggestion !== item.name && (
            <TouchableOpacity
              onPress={() => onUpdate({ name: item.suggestion, productId: undefined })}
            >
              <Text style={{ color: colors.accent, paddingBottom: 10 }}>
                Use {item.suggestion}
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={{
              backgroundColor: colors.surface,
              borderRadius: 8,
              paddingHorizontal: 12,
              paddingVertical: 10,
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
            onPress={() => setItemNameModalVisible(true)}
          >
            <Text style={{ color: colors.text, fontSize: 16 }}>
              {item.discount !== undefined
                ? "Choose saved product"
                : item.name || "Select or enter item name"}
            </Text>
            <Ionicons
              name="chevron-down"
              size={20}
              color={colors.textSecondary}
            />
          </TouchableOpacity>
          <Text
            style={{
              fontSize: 14,
              color: colors.textSecondary,
              marginBottom: 8,
              marginTop: 12,
            }}
          >
            Receipt Code
          </Text>
          <TextInput
            style={{
              backgroundColor: colors.surface,
              color: colors.text,
              borderRadius: 8,
              paddingHorizontal: 12,
              paddingVertical: 10,
              fontSize: 16,
            }}
            placeholder="Printed product name or code"
            placeholderTextColor={colors.textMuted}
            value={item.code || ""}
            onChangeText={(text) => onUpdate({ code: text })}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
          />
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 14,
                  color: colors.textSecondary,
                  marginBottom: 8,
                  marginTop: 12,
                }}
              >
                Quantity
              </Text>
              <TextInput
                style={{
                  backgroundColor: colors.surface,
                  color: colors.text,
                  borderRadius: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  fontSize: 16,
                }}
                placeholder="1"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                value={item.quantity}
                onChangeText={(text) => onUpdate({ quantity: text })}
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 14,
                  color: colors.textSecondary,
                  marginBottom: 8,
                  marginTop: 12,
                }}
              >
                Unit
              </Text>
              <TouchableOpacity
                style={{
                  backgroundColor: colors.surface,
                  borderRadius: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
                onPress={() => setUnitModalVisible(true)}
              >
                <Text style={{ color: colors.text, fontSize: 16 }}>
                  {item.unit || "Select unit"}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={20}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>
            </View>
          </View>

          <Text
            style={{
              fontSize: 14,
              color: colors.textSecondary,
              marginBottom: 8,
              marginTop: 12,
            }}
          >
            {item.priceIsTotal ? "Line price before discount *" : "Price per unit *"}
          </Text>
          <TextInput
            style={{
              backgroundColor: colors.surface,
              color: colors.text,
              borderRadius: 8,
              paddingHorizontal: 12,
              paddingVertical: 10,
              fontSize: 16,
            }}
            placeholder="0.00"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
            value={item.price}
            onChangeText={(text) => onUpdate({ price: sanitizePrice(text) })}
            returnKeyType="done"
          />
          {rate && (
            <Text style={{ color: colors.textSecondary, marginTop: 8 }}>
              {currency} {rate}
            </Text>
          )}
          {item.discount !== undefined && (
            <>
              <Text
                style={{
                  color: colors.textSecondary,
                  marginTop: 12,
                  marginBottom: 8,
                }}
              >
                Discount for this line ({currency})
              </Text>
              <TextInput
                accessibilityLabel="Line discount"
                style={{
                  backgroundColor: colors.surface,
                  color: colors.text,
                  borderRadius: 8,
                  padding: 12,
                  fontSize: 16,
                }}
                placeholder="0.00"
                keyboardType="decimal-pad"
                value={item.discount}
                onChangeText={(text) =>
                  onUpdate({ discount: sanitizePrice(text) })
                }
              />
            </>
          )}
          {item.check && (
            <TouchableOpacity
              disabled={!readyLine(item)}
              onPress={() => {
                onUpdate({ check: undefined, suggestedProduct: undefined });
                onToggleExpand();
              }}
            >
              <Text
                style={{
                  color: readyLine(item) ? colors.accent : colors.textMuted,
                  fontWeight: "600",
                  paddingVertical: 12,
                }}
              >
                {readyLine(item) ? "Confirm item" : "Complete the fields above"}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <UnitModal
        visible={unitModalVisible}
        selectedUnit={item.unit}
        onSelect={handleSelectUnit}
        onClose={() => setUnitModalVisible(false)}
      />

      <ItemNameModal
        visible={itemNameModalVisible}
        selectedName={item.name}
        onSelect={handleSelectName}
        onClose={() => setItemNameModalVisible(false)}
      />
    </View>
  );
}
