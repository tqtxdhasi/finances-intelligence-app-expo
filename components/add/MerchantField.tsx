// components/add/MerchantField.tsx
import { locationResultKey } from "@/hooks/location/createLocation";
import { useGetMerchantById } from "@/hooks/merchant/useGetMerchantById";
import type { Location } from "@/types/data";
import type { ScanDefaults } from "@/utils/receiptLab";
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useId, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import MerchantSelectorModal from "./MerchantSelectorModal";

interface Props {
  scan?: { vendor: string; autofill?: ScanDefaults };
  merchantId?: string;
  locationId?: string;
  merchantName: string;
  merchantAddress: string;
  onMerchantSelect: (merchant: {
    id: string;
    name: string;
    address: string;
    locationId?: string;
  }) => void;
}

// Subcomponent so useGetMerchantById is only called when we actually have an id.
function MerchantLocationsPills({
  merchantId,
  locationId,
  merchantAddress,
  onSelect,
  onAdd,
}: {
  merchantId: string;
  locationId?: string;
  merchantAddress: string;
  onSelect: (loc: Location) => void;
  onAdd: () => void;
}) {
  const { colors } = useTheme();
  const { data } = useGetMerchantById(merchantId);
  const locations = data?.locations ?? [];

  return (
    <View style={styles.pillsWrap}>
      {locations.length > 0 ? (
        locations.map((loc) => {
          const selected = locationId === loc.id;
          return (
            <TouchableOpacity
              key={loc.id}
              style={[
                styles.pill,
                selected
                  ? {
                      backgroundColor: colors.accent,
                      borderColor: colors.accent,
                    }
                  : {
                      backgroundColor: colors.surfaceLight,
                      borderColor: colors.border,
                    },
              ]}
              onPress={() => onSelect(loc)}
            >
              <Text
                style={[
                  styles.pillText,
                  { color: selected ? "#fff" : colors.text },
                ]}
                numberOfLines={1}
              >
                {loc.location_address}
              </Text>
            </TouchableOpacity>
          );
        })
      ) : merchantAddress ? (
        // Fallback while the merchant query is loading (or the merchant has 0
        // locations): still show the picked address so the field isn't blank.
        <View
          style={[
            styles.pill,
            { backgroundColor: colors.accent, borderColor: colors.accent },
          ]}
        >
          <Text style={[styles.pillText, { color: "#fff" }]} numberOfLines={1}>
            {merchantAddress}
          </Text>
        </View>
      ) : null}
      <TouchableOpacity
        style={[styles.pill, styles.addPill, { borderColor: colors.accent }]}
        onPress={onAdd}
      >
        <Ionicons name="add" size={16} color={colors.accent} />
        <Text style={[styles.addPillText, { color: colors.accent }]}>Add</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function MerchantField({
  scan,
  merchantId,
  locationId,
  merchantName,
  merchantAddress,
  onMerchantSelect,
}: Props) {
  const { colors } = useTheme();
  const router = useRouter();
  const client = useQueryClient();
  const picker = useId();
  const receiptAddress = scan?.autofill?.receiptAddress;
  const [modalVisible, setModalVisible] = useState(false);

  const handleSelectMerchant = (merchant: {
    id: string;
    name: string;
    address: string;
    locationId?: string;
  }) => {
    onMerchantSelect(merchant);
    setModalVisible(false);
  };

  // Pick up a location created via the + pill.
  useFocusEffect(
    useCallback(() => {
      const queryKey = locationResultKey(picker);
      const created = client.getQueryData<Location>(queryKey);
      if (!created || !merchantId) return;
      client.removeQueries({ queryKey, exact: true });
      void client.invalidateQueries({ queryKey: ["merchant", merchantId] });
      onMerchantSelect({
        id: merchantId,
        name: merchantName,
        address: created.location_address,
        locationId: created.id,
      });
    }, [client, picker, merchantId, merchantName, onMerchantSelect]),
  );

  const handleAddLocation = () => {
    if (!merchantId) return;
    router.push({
      pathname: "/location/create",
      params: { picker, merchantId, initialName: receiptAddress || merchantName },
    });
  };

  const handleSelectLocation = (loc: Location) => {
    if (!merchantId) return;
    onMerchantSelect({
      id: merchantId,
      name: merchantName,
      address: loc.location_address,
      locationId: loc.id,
    });
  };

  return (
    <>
      <View>
        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
          Merchant *
        </Text>
        <TouchableOpacity
          style={[styles.selector, { backgroundColor: colors.surfaceLight }]}
          onPress={() => setModalVisible(true)}
        >
          <Text style={[styles.selectorText, { color: colors.text }]}>
            {merchantName || "Select Merchant"}
          </Text>
          <Ionicons
            name="chevron-down"
            size={20}
            color={colors.textSecondary}
          />
        </TouchableOpacity>

        {scan && !merchantId && (
          <View style={styles.pillsWrap}>
            {scan.autofill?.merchantChoices?.map((choice) => (
              <TouchableOpacity
                key={choice.id}
                style={[styles.pill, { borderColor: colors.border }]}
                onPress={() => handleSelectMerchant(choice)}
              >
                <Text style={[styles.pillText, { color: colors.text }]}>
                  {choice.name}{choice.hint ? " · " + choice.hint : ""}
                </Text>
              </TouchableOpacity>
            ))}
            {!scan.autofill?.merchantChoices?.length && (
            <TouchableOpacity
              style={[styles.pill, styles.addPill, { borderColor: colors.accent }]}
              onPress={() => router.push({
                pathname: "/merchant/create",
                params: { picker, initialName: scan.vendor, initialLocationQuery: receiptAddress || scan.vendor },
              })}
            >
              <Ionicons name="add" size={16} color={colors.accent} />
              <Text style={[styles.addPillText, { color: colors.accent }]}>
                Add {scan.vendor || "merchant"}
              </Text>
            </TouchableOpacity>
            )}
          </View>
        )}
        {merchantId && (
          <>
            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
              Location
            </Text>
            {!locationId && receiptAddress && (
              <Text style={{ color: colors.textSecondary }}>{receiptAddress}</Text>
            )}
            <MerchantLocationsPills
              merchantId={merchantId}
              locationId={locationId}
              merchantAddress={merchantAddress}
              onSelect={handleSelectLocation}
              onAdd={handleAddLocation}
            />
          </>
        )}
      </View>

      <MerchantSelectorModal
        resultPicker={picker}
        initialLocationQuery={receiptAddress || scan?.vendor}
        visible={modalVisible}
        onOpen={() => setModalVisible(true)}
        onSelectMerchant={handleSelectMerchant}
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
  selectorText: { fontSize: 16 },
  pillsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    maxWidth: 220,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  pillText: {
    fontSize: 14,
    flexShrink: 1,
  },
  addPill: {
    backgroundColor: "transparent",
    borderStyle: "dashed",
  },
  addPillText: {
    fontSize: 14,
    fontWeight: "500",
  },
});
