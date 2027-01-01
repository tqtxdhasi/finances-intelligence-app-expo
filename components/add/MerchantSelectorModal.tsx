// components/add/MerchantSelectorModal.tsx
import { merchantResultKey } from "@/hooks/merchant/createMerchant";
import { getRecentMerchants } from "@/hooks/merchant/getRecentMerchants";
import { searchMerchants } from "@/hooks/merchant/searchMerchants";
import { Location } from "@/types/data";
import { MerchantWithLocations } from "@/types/merchant";
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useId, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";

interface Props {
  resultPicker?: string;
  initialLocationQuery?: string;
  visible: boolean;
  onSelectMerchant: (merchant: {
    id: string;
    name: string;
    address: string;
    locationId?: string;
  }) => void;
  onOpen: () => void;
  onClose: () => void;
}

export default function MerchantSelectorModal({
  resultPicker,
  initialLocationQuery,
  visible,
  onSelectMerchant,
  onOpen,
  onClose: closeModal,
}: Props) {
  const { colors } = useTheme();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [merchants, setMerchants] = useState<MerchantWithLocations[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedMerchant, setSelectedMerchant] =
    useState<MerchantWithLocations | null>(null);

  const defaultPicker = useId();
  const picker = resultPicker ?? defaultPicker;
  const client = useQueryClient();
  const request = useRef(0);

  const onClose = useCallback(() => {
    request.current++;
    setSearchQuery("");
    setSelectedMerchant(null);
    setMerchants([]);
    closeModal();
  }, [closeModal]);

  const search = async (text: string) => {
    const current = ++request.current;
    setSearchQuery(text);
    setLoading(true);
    try {
      const results = text.trim()
        ? await searchMerchants(text.trim())
        : await getRecentMerchants(10);
      if (current === request.current) setMerchants(results);
    } catch (error) {
      if (current === request.current) setMerchants([]);
      console.error("Failed to load merchants:", error);
    } finally {
      if (current === request.current) setLoading(false);
    }
  };

  const handleSelectMerchant = useCallback(
    (merchant: MerchantWithLocations) => {
      if (merchant.locations.length > 1) {
        Keyboard.dismiss();
        setSelectedMerchant(merchant);
        return;
      }
      const location = merchant.locations[0];
      onSelectMerchant({
        id: merchant.id,
        name: merchant.name,
        address: location?.location_address ?? "",
        locationId: location?.id,
      });
      onClose();
    },
    [onClose, onSelectMerchant],
  );

  useFocusEffect(
    useCallback(() => {
      const queryKey = merchantResultKey(picker);
      const created = client.getQueryData<MerchantWithLocations>(queryKey);
      if (!created) return;
      client.removeQueries({ queryKey, exact: true });
      handleSelectMerchant(created);
      if (created.locations.length > 1) onOpen();
    }, [client, picker, handleSelectMerchant, onOpen]),
  );

  const handleSelectLocation = (location: Location) => {
    if (selectedMerchant) {
      onSelectMerchant({
        id: selectedMerchant.id,
        name: selectedMerchant.name,
        address: location.location_address,
        locationId: location.id,
      });
      onClose();
    }
  };

  const handleAddMerchant = () => {
    Keyboard.dismiss();
    onClose();
    router.push({
      pathname: "/merchant/create",
      params: { picker, initialName: searchQuery.trim(), ...(initialLocationQuery && { initialLocationQuery }) },
    });
  };

  const renderMerchantItem = ({ item }: { item: MerchantWithLocations }) => (
    <TouchableOpacity
      style={[styles.item, { borderBottomColor: colors.border }]}
      onPress={() => handleSelectMerchant(item)}
    >
      <View style={styles.itemContent}>
        <Text style={[styles.itemName, { color: colors.text }]}>
          {item.name}
        </Text>
        {item.locations.length > 0 && (
          <Text style={[styles.locationHint, { color: colors.textSecondary }]}>
            {item.locations.length} location
            {item.locations.length !== 1 ? "s" : ""}
          </Text>
        )}
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
    </TouchableOpacity>
  );

  const renderLocationPicker = () => (
    <View>
      <TouchableOpacity
        style={styles.backButton}
        onPress={() => setSelectedMerchant(null)}
      >
        <Ionicons name="arrow-back" size={24} color={colors.accent} />
        <Text style={[styles.backText, { color: colors.accent }]}>
          Back to merchants
        </Text>
      </TouchableOpacity>
      <Text style={[styles.locationTitle, { color: colors.text }]}>
        Select a location for {selectedMerchant?.name}
      </Text>
      <FlatList
        data={selectedMerchant?.locations || []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.item, { borderBottomColor: colors.border }]}
            onPress={() => handleSelectLocation(item)}
          >
            <Text style={[styles.itemName, { color: colors.text }]}>
              {item.location_address}
            </Text>
            <Text
              style={[styles.locationDetail, { color: colors.textSecondary }]}
            >
              {item.city}, {item.country_code}
            </Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );

  return (
    <Modal
      animationType="slide"
      transparent
      visible={visible}
      onShow={() => void search("")}
      onRequestClose={onClose}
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
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {selectedMerchant ? "Select Location" : "Select Merchant"}
              </Text>
              <TouchableOpacity onPress={onClose}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {!selectedMerchant && (
              <View style={styles.searchRow}>
                <TextInput
                  style={[
                    styles.searchInput,
                    {
                      backgroundColor: colors.surfaceLight,
                      color: colors.text,
                    },
                  ]}
                  placeholder="Search merchants..."
                  placeholderTextColor={colors.textMuted}
                  value={searchQuery}
                  onChangeText={search}
                />
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Add merchant"
                  style={[styles.addButton, { backgroundColor: colors.accent }]}
                  onPress={handleAddMerchant}
                >
                  <Ionicons name="add" size={24} color="#fff" />
                </TouchableOpacity>
              </View>
            )}

            {!selectedMerchant && loading && (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.accent} />
              </View>
            )}

            {!loading &&
              !selectedMerchant &&
              merchants.length === 0 &&
              searchQuery.trim() === "" && (
                <View style={styles.emptyContainer}>
                  <Ionicons
                    name="storefront-outline"
                    size={60}
                    color={colors.textMuted}
                  />
                  <Text style={[styles.emptyTitle, { color: colors.text }]}>
                    No merchants yet
                  </Text>
                  <Text
                    style={[
                      styles.emptySubtitle,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Add a merchant to start tracking your expenses.
                  </Text>
                </View>
              )}
            {!loading &&
              !selectedMerchant &&
              merchants.length === 0 &&
              searchQuery.trim() !== "" && (
                <View style={styles.emptyContainer}>
                  <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                    {`No merchants found for "${searchQuery}"`}
                  </Text>
                </View>
              )}

            {!loading && !selectedMerchant && merchants.length > 0 && (
              <FlatList
                keyboardShouldPersistTaps="handled"
                data={merchants}
                keyExtractor={(item) => item.id}
                renderItem={renderMerchantItem}
                style={styles.list}
              />
            )}

            {selectedMerchant && renderLocationPicker()}
          </View>
        </TouchableWithoutFeedback>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    borderRadius: 20,
    padding: 20,
    width: "90%",
    maxHeight: "80%",
    borderWidth: 1,
  },
  modalHeader: {
    marginBottom: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  loadingContainer: {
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
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    maxHeight: 400,
  },
  item: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
  },
  itemContent: {
    flex: 1,
  },
  itemName: {
    fontSize: 16,
    fontWeight: "500",
  },
  locationHint: {
    fontSize: 12,
    marginTop: 2,
  },
  locationDetail: {
    fontSize: 12,
    marginTop: 2,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  backText: {
    fontSize: 16,
    marginLeft: 8,
  },
  locationTitle: {
    fontSize: 16,
    fontWeight: "500",
    marginBottom: 12,
  },
});
