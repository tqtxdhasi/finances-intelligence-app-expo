// components/data/ProductsListProduct.tsx
import { useDeleteProduct } from "@/hooks/product/deleteProductById";
import { useSettingsStore } from "@/stores/settingsStore";
import { Product } from "@/types/data";
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

interface ProductsListProductProps {
  product: Pick<Product, "id" | "name"> & {
    measurement: string;
    occurrenceCount: number;
    totalSpent: number;
    category: string | null;
  };
}

export const ProductsListProduct: React.FC<ProductsListProductProps> = ({
  product,
}) => {
  const { colors } = useTheme();
  const { currency: userCurrency } = useSettingsStore();

  return (
    <View style={[styles.listProduct, { backgroundColor: colors.surface }]}>
      <View style={styles.listProductContent}>
        <View style={styles.itemHeader}>
          <Text style={[styles.listProductTitle, { color: colors.text }]}>
            {product.name}
          </Text>
        </View>
        {!!product.measurement && (
          <Text style={[styles.normalizedName, { color: colors.accent }]}>
            {product.measurement} recorded
          </Text>
        )}
        <View style={styles.listProductStats}>
          <Text
            style={[styles.listProductStat, { color: colors.textSecondary }]}
          >
            {product.occurrenceCount} purchases
          </Text>
          <Text
            style={[styles.listProductStat, { color: colors.textSecondary }]}
          >
            {userCurrency} {product.totalSpent.toFixed(2)}
          </Text>
          {product.category && (
            <View
              style={[
                styles.categoryTag,
                { backgroundColor: colors.surfaceLight },
              ]}
            >
              <Text
                style={[
                  styles.categoryTagText,
                  { color: colors.textSecondary },
                ]}
              >
                {product.category}
              </Text>
            </View>
          )}
        </View>
      </View>
      <View style={styles.listProductActions}>
        <TouchableOpacity
          onPress={() => router.push(`/product/edit/${product.id}`)}
          style={styles.actionButton}
        >
          <Ionicons
            name="create-outline"
            size={20}
            color={colors.textSecondary}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};
const styles = StyleSheet.create({
  listProduct: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  listProductContent: {
    flex: 1,
  },
  listProductTitle: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 4,
  },
  listProductStats: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4,
  },
  listProductStat: {
    fontSize: 12,
  },
  listProductActions: {
    flexDirection: "row",
    gap: 12,
  },
  actionButton: {
    padding: 4,
  },
  itemHeader: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginBottom: 4,
  },
  normalizedName: {
    fontSize: 12,
    fontFamily: "monospace",
  },
  categoryTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  categoryTagText: {
    fontSize: 10,
  },
});
