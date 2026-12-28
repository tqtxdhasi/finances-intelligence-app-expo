import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import countries from "i18n-iso-countries/index";
import enLocale from "i18n-iso-countries/langs/en.json";
import React, { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

countries.registerLocale(enLocale);

interface Props {
  visible: boolean;
  selectedCountry: string; // country code (ISO 3166-1 alpha-2)
  onSelectCountry: (code: string) => void;
  onClose: () => void;
  preferredCountry?: string; // optional country to show at the top
}

export default function CountryModal({
  visible,
  selectedCountry,
  onSelectCountry,
  onClose,
  preferredCountry,
}: Props) {
  const { colors } = useTheme();
  const [searchQuery, setSearchQuery] = useState("");

  // Get all countries as an array of {code, name}
  const allCountries = useMemo(() => {
    const countryNames = countries.getNames("en");
    return Object.entries(countryNames).map(([code, name]) => ({
      code,
      name,
    }));
  }, []);

  // Sort: preferred country first, then alphabetical by name
  const sortedCountries = useMemo(() => {
    let list = [...allCountries];
    if (preferredCountry) {
      const index = list.findIndex((c) => c.code === preferredCountry);
      if (index !== -1) {
        const [preferred] = list.splice(index, 1);
        list = [preferred, ...list];
      }
    }
    return list;
  }, [allCountries, preferredCountry]);

  const filteredCountries = sortedCountries.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.code.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View
        style={[styles.modalOverlay, { backgroundColor: "rgba(0,0,0,0.5)" }]}
      >
        <View
          style={[
            styles.modalContainer,
            {
              backgroundColor: colors.surface,
            },
          ]}
        >
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Select Country
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          <TextInput
            style={[
              styles.searchInput,
              {
                backgroundColor: colors.surfaceLight,
                color: colors.text,
                borderColor: colors.border,
              },
            ]}
            placeholder="Search by name or code..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />

          <FlatList
            data={filteredCountries}
            keyExtractor={(item) => item.code}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.countryItem,
                  { borderBottomColor: colors.border },
                ]}
                onPress={() => {
                  onSelectCountry(item.code);
                  setSearchQuery("");
                }}
              >
                <View style={styles.countryItemInfo}>
                  <Text
                    style={[styles.countryItemName, { color: colors.text }]}
                  >
                    {item.name}
                  </Text>
                  <Text
                    style={[
                      styles.countryItemCode,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {item.code}
                  </Text>
                </View>
                {selectedCountry === item.code && (
                  <Ionicons name="checkmark" size={20} color={colors.accent} />
                )}
              </TouchableOpacity>
            )}
            style={styles.countryList}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    borderRadius: 20,
    padding: 20,
    width: "90%",
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
  },
  searchInput: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 16,
    borderWidth: 1,
  },
  countryList: {
    maxHeight: 300,
  },
  countryItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
  },
  countryItemInfo: {
    flex: 1,
  },
  countryItemName: {
    fontSize: 16,
    fontWeight: "bold",
  },
  countryItemCode: {
    fontSize: 12,
    marginTop: 2,
  },
});
