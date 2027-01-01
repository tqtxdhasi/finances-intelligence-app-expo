import {imageSource} from "@/hooks/receipt/uploadReceipt";
// components/merchant/MerchantForm.tsx
import FilePreviewModal from "@/components/add/FilePreviewModal";
import GalleryButton from "@/components/add/GalleryButton";
import LocationPicker from "@/components/add/LocationPicker";
import IndustryTypeModal from "@/components/data/merchants/IndustryTypeModal";
import CountryModal from "@/components/profile/CountryModal";
import { INDUSTRY_TYPES } from "@/data/industry-types-stripe";
import { useFileUpload } from "@/utils/useFileUpload";
import { useSettingsStore } from "@/stores/settingsStore";
import { Location } from "@/types/data";
import { Merchant } from "@/types/merchant";
import { ReceiptFile } from "@/types/receipt";
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import countries from "i18n-iso-countries/index";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

interface MerchantFormProps {
  initialData?: Partial<Merchant>;
  initialLocations?: Location[];
  initialLocationQuery?: string;
  initialLogo?: string | null;
  submitLabel: string;
  onSubmit: (data: any) => Promise<void>;
  isSubmitting?: boolean;
}

export default function MerchantForm({
  initialData = {},
  initialLocations = [],
  initialLocationQuery,
  initialLogo = null,
  submitLabel,
  onSubmit,
  isSubmitting: externalSubmitting,
}: MerchantFormProps) {
  const router = useRouter();
  const { colors, styles: themeStyles } = useTheme();
  const { country: userCountry } = useSettingsStore();
  const { uploadFile, isUploading } = useFileUpload();

  // Local state
  const [name, setName] = useState(initialData.name || "");
  const [alternativeNames, setAlternativeNames] = useState<string[]>(
    initialData.alternative_names || [],
  );
  const [currentAlias, setCurrentAlias] = useState("");
  const [domain, setDomain] = useState(initialData.domain || "");
  const [industryType, setIndustryType] = useState(
    initialData.industry_type || "",
  );
  const [countryCode, setCountryCode] = useState(
    initialData.country_code || userCountry || "",
  );
  const [taxRegistrationId, setTaxRegistrationId] = useState(
    initialData.tax_registration_id || "",
  );
  const [logo, setLogo] = useState<ReceiptFile | null>(
    initialLogo ? { uri: initialLogo, type: "image/jpeg", name: "logo" } : null,
  );
  const [locations, setLocations] = useState<Location[]>(initialLocations);
  const [saving, setSaving] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [industryModalVisible, setIndustryModalVisible] = useState(false);
  const [countryModalVisible, setCountryModalVisible] = useState(false);

  // Combined loading state
  const isSubmitting =
    externalSubmitting !== undefined
      ? externalSubmitting
      : saving || isUploading;

  const handleLogoSelected = (file: ReceiptFile) => setLogo(file);
  const handleRemoveLogo = () => setLogo(null);
  const handlePreviewLogo = () => logo && setPreviewVisible(true);

  const getCountryName = (code: string) => {
    if (!code) return "Select country";
    const name = countries.getName(code, "en");
    return name ? `${name} (${code})` : code;
  };

  const addAlias = () => {
    const trimmed = currentAlias.trim();
    if (trimmed && !alternativeNames.includes(trimmed)) {
      setAlternativeNames([...alternativeNames, trimmed]);
      setCurrentAlias("");
    }
  };

  const removeAlias = (index: number) => {
    setAlternativeNames(alternativeNames.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert("Error", "Merchant name is required");
      return;
    }

    setSaving(true);
    try {
      // --- Upload logo if it's a local file ---
      let logoKey: string | null = null;
      if (logo) {
        try {
          logoKey = await uploadFile(logo, "logos");
        } catch (err) {
          // Upload failed – log but continue without logo
          console.warn("Logo upload failed:", err);
          Alert.alert(
            "Warning",
            "Logo upload failed, but merchant will be saved without it.",
          );
        }
      }

      const formData = {
        name: name.trim(),
        alternative_names: alternativeNames.length ? alternativeNames : null,
        domain: domain.trim() || null,
        merchant_logo: logoKey, // store the remote key, not local URI
        industry_type: industryType.trim() || null,
        country_code: countryCode.trim() || null,
        tax_registration_id: taxRegistrationId.trim() || null,
        locations: locations.map((loc) => ({
          location_address: loc.location_address,
          city: loc.city,
          province: loc.province || null,
          country_code: loc.country_code,
          zip: loc.zip,
          external_place_id: loc.external_place_id || null,
          latitude: loc.latitude || null,
          longitude: loc.longitude || null,
        })),
      };

      await onSubmit(formData);
      // Parent will handle navigation/success
    } catch (error) {
      Alert.alert("Error", "Failed to save merchant");
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView style={[themeStyles.container, styles.container]} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[themeStyles.title, styles.title]}>
            {initialData.id ? "Edit Merchant" : "New Merchant"}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Logo section */}
        <View>
          {logo ? (
            <TouchableOpacity
              style={[
                styles.filePreview,
                { backgroundColor: colors.surfaceLight },
              ]}
              onPress={handlePreviewLogo}
            >
              <Image
                source={imageSource(logo.uri)}
                style={styles.imagePreview}
                resizeMode="contain"
              />
              <TouchableOpacity
                onPress={handleRemoveLogo}
                style={styles.removeFile}
              >
                <Ionicons name="close-circle" size={24} color={colors.error} />
              </TouchableOpacity>
              {isUploading && (
                <View style={styles.uploadOverlay}>
                  <ActivityIndicator size="large" color="#fff" />
                  <Text style={styles.uploadOverlayText}>Uploading logo…</Text>
                </View>
              )}
            </TouchableOpacity>
          ) : (
            <GalleryButton onFileSelected={handleLogoSelected} />
          )}
        </View>

        {/* Basic info – unchanged, but add loading state to inputs */}
        <Text style={[styles.inputLabel, { color: colors.text }]}>Name *</Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.surfaceLight, color: colors.text },
          ]}
          placeholder="Merchant name"
          placeholderTextColor={colors.textMuted}
          value={name}
          onChangeText={setName}
          editable={!isSubmitting}
        />

        <Text style={[styles.inputLabel, { color: colors.text }]}>
          Alternative Names
        </Text>
        <Text style={[styles.helperText, { color: colors.textSecondary }]}>
          Common names this merchant appears as on receipts
        </Text>

        <View style={styles.aliasInputContainer}>
          <TextInput
            style={[
              styles.aliasInput,
              { backgroundColor: colors.surfaceLight, color: colors.text },
            ]}
            placeholder="e.g., Starbucks Coffee"
            placeholderTextColor={colors.textMuted}
            value={currentAlias}
            onChangeText={setCurrentAlias}
            editable={!isSubmitting}
            onSubmitEditing={addAlias}
          />
          <TouchableOpacity
            style={[styles.addButton, { backgroundColor: colors.accent }]}
            onPress={addAlias}
          >
            <Ionicons name="add" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        {alternativeNames.length > 0 && (
          <View style={styles.aliasesList}>
            {alternativeNames.map((alias, index) => (
              <View
                key={index}
                style={[
                  styles.aliasChip,
                  { backgroundColor: colors.surfaceLight },
                ]}
              >
                <Text style={[styles.aliasText, { color: colors.text }]}>
                  {alias}
                </Text>
                <TouchableOpacity onPress={() => removeAlias(index)}>
                  <Ionicons
                    name="close-circle"
                    size={20}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        <Text style={[styles.inputLabel, { color: colors.text }]}>Domain</Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.surfaceLight, color: colors.text },
          ]}
          placeholder="e.g., starbucks.com"
          placeholderTextColor={colors.textMuted}
          value={domain}
          editable={!isSubmitting}
          onChangeText={setDomain}
        />

        <Text style={[styles.inputLabel, { color: colors.text }]}>
          Industry type
        </Text>
        <TouchableOpacity
          style={[
            styles.dropdownButton,
            {
              backgroundColor: colors.surfaceLight,
              borderColor: colors.border,
            },
          ]}
          onPress={() => setIndustryModalVisible(true)}
        >
          <Text style={[styles.dropdownButtonText, { color: colors.text }]}>
            {INDUSTRY_TYPES.find((t) => t.value === industryType)?.label ||
              "Select industry"}
          </Text>
          <Ionicons name="chevron-down" size={20} color={colors.textMuted} />
        </TouchableOpacity>

        <Text style={[styles.inputLabel, { color: colors.text }]}>Country</Text>
        <TouchableOpacity
          style={[
            styles.dropdownButton,
            {
              backgroundColor: colors.surfaceLight,
              borderColor: colors.border,
            },
          ]}
          onPress={() => setCountryModalVisible(true)}
        >
          <Text style={[styles.dropdownButtonText, { color: colors.text }]}>
            {getCountryName(countryCode)}
          </Text>
          <Ionicons name="chevron-down" size={20} color={colors.textMuted} />
        </TouchableOpacity>

        <Text style={[styles.inputLabel, { color: colors.text }]}>
          Tax registration ID
        </Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.surfaceLight, color: colors.text },
          ]}
          placeholder="e.g., 12-3456789"
          placeholderTextColor={colors.textMuted}
          value={taxRegistrationId}
          editable={!isSubmitting}
          onChangeText={setTaxRegistrationId}
        />

        <LocationPicker
          initialQuery={initialLocationQuery}
          locations={locations}
          onLocationsChange={setLocations}
          countryCode={countryCode}
        />

        {/* Save Button with loading indicator */}
        <TouchableOpacity
          style={[styles.saveButton, { backgroundColor: colors.accent }]}
          onPress={handleSave}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={[styles.saveButtonText, { color: colors.text }]}>
              {submitLabel}
            </Text>
          )}
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>

      <IndustryTypeModal
        visible={industryModalVisible}
        selectedIndustry={industryType}
        industries={INDUSTRY_TYPES}
        onSelectIndustry={(value) => {
          setIndustryType(value);
          setIndustryModalVisible(false);
        }}
        onClose={() => setIndustryModalVisible(false)}
      />

      <CountryModal
        visible={countryModalVisible}
        selectedCountry={countryCode}
        onSelectCountry={(code) => {
          setCountryCode(code);
          setCountryModalVisible(false);
        }}
        onClose={() => setCountryModalVisible(false)}
        preferredCountry={userCountry}
      />

      <FilePreviewModal
        visible={previewVisible}
        file={logo}
        onClose={() => setPreviewVisible(false)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
  },
  backButton: { width: 40 },
  title: { fontSize: 24, textAlign: "center" },
  filePreview: {
    marginTop: 16,
    alignItems: "center",
    borderRadius: 8,
    padding: 12,
    position: "relative",
  },
  imagePreview: { width: "100%", height: 200, borderRadius: 8 },
  removeFile: { position: "absolute", top: 8, right: 8 },
  inputLabel: { fontSize: 14, marginBottom: 8, marginTop: 12 },
  input: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  saveButton: {
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 20,
  },
  saveButtonText: { fontSize: 16, fontWeight: "bold" },
  dropdownButton: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
  },
  dropdownButtonText: { fontSize: 16 },
  helperText: { fontSize: 12, marginTop: 4 },
  aliasInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
  },
  aliasInput: {
    flex: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginRight: 8,
  },
  addButton: {
    padding: 10,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  aliasesList: { flexDirection: "row", flexWrap: "wrap", marginTop: 12 },
  aliasChip: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    marginBottom: 8,
  },
  aliasText: { fontSize: 14, marginRight: 6 },
  uploadOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
  },
  uploadOverlayText: {
    color: "#fff",
    marginTop: 8,
    fontWeight: "500",
  },
});
