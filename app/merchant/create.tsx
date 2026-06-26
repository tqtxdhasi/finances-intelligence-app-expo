import FilePreviewModal from "@/components/add/FilePreviewModal";
import GalleryButton from "@/components/add/GalleryButton";
import LocationPicker from "@/components/add/LocationPicker";
import IndustryTypeModal from "@/components/data/merchants/IndustryTypeModal";
import CountryModal from "@/components/profile/CountryModal";
import { createMerchant } from "@/hooks/merchant/createMerchant";
import { useSettingsStore } from "@/stores/settingsStore";
import { Location } from "@/types/data";
import { ReceiptFile } from "@/types/receipt";
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import countries from "i18n-iso-countries";
import React, { useState } from "react";
import {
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

// -------------------------------------------------------------------
// FULL STRIPE ISSUING MERCHANT CATEGORIES (as of 2025)
// Sorted alphabetically by label for easier searching
// -------------------------------------------------------------------
export const INDUSTRY_TYPES = [
  { label: "Accommodation", value: "accommodation" },
  { label: "Administrative Services", value: "administrative_services" },
  { label: "Advertising", value: "advertising" },
  { label: "Agricultural Services", value: "agricultural_services" },
  { label: "Automotive", value: "automotive" },
  {
    label: "Cable, Satellite & Other Pay TV",
    value: "cable_satellite_other_pay_tv",
  },
  { label: "Catering", value: "catering" },
  {
    label: "Charitable & Social Service Organizations",
    value: "charitable_social_service_organizations",
  },
  { label: "Chemicals & Allied Products", value: "chemicals_allied_products" },
  { label: "Child Care", value: "child_care" },
  { label: "Computers & Software", value: "computers_software" },
  { label: "Construction", value: "construction" },
  { label: "Consulting", value: "consulting" },
  { label: "Courier Services", value: "courier_services" },
  { label: "Dental", value: "dental" },
  {
    label: "Digital Goods – Applications",
    value: "digital_goods_applications",
  },
  { label: "Digital Goods – Games", value: "digital_goods_games" },
  { label: "Digital Goods – Software", value: "digital_goods_software" },
  { label: "Digital Goods – Other", value: "digital_goods_other" },
  { label: "Discount Stores", value: "discount_stores" },
  { label: "Durable Goods", value: "durable_goods" },
  { label: "Education", value: "education" },
  { label: "Electronics Repair", value: "electronics_repair" },
  { label: "Entertainment", value: "entertainment" },
  { label: "Events & Tickets", value: "events_tickets" },
  { label: "Financial Institutions", value: "financial_institutions" },
  { label: "Florists", value: "florists" },
  { label: "Food & Catering", value: "food_catering" },
  { label: "Freight & Trucking", value: "freight_trucking" },
  { label: "Fuel Dealers – Heating Oil", value: "fuel_dealers_heating_oil" },
  {
    label: "Fuel Dealers – Non‑Automotive",
    value: "fuel_dealers_non_automotive",
  },
  { label: "Funeral Services", value: "funeral_services" },
  {
    label: "Furniture & Home Furnishings",
    value: "furniture_home_furnishings",
  },
  { label: "Gambling", value: "gambling" },
  { label: "Gas Stations", value: "gas_stations" },
  { label: "General Contractors", value: "general_contractors" },
  { label: "Gift Card & Novelty Stores", value: "gift_card_novelty_stores" },
  { label: "Grocery Stores", value: "grocery_stores" },
  { label: "Health & Beauty Spas", value: "health_beauty_spas" },
  { label: "Hardware Stores", value: "hardware_stores" },
  { label: "Industrial Supplies", value: "industrial_supplies" },
  {
    label: "Insurance Sales & Underwriting",
    value: "insurance_sales_underwriting",
  },
  { label: "Internet Services", value: "internet_services" },
  { label: "Legal Services & Attorneys", value: "legal_services_attorneys" },
  { label: "Logistics", value: "logistics" },
  { label: "Lodging – Hotels & Motels", value: "lodging_hotels_motels" },
  { label: "Manufacturing", value: "manufacturing" },
  { label: "Marketplaces", value: "marketplaces" },
  { label: "Miscellaneous", value: "miscellaneous" },
  {
    label: "Miscellaneous Public Services",
    value: "miscellaneous_public_services",
  },
  { label: "Miscellaneous Repair Shops", value: "miscellaneous_repair_shops" },
  { label: "Motion Picture Theaters", value: "motion_picture_theaters" },
  { label: "Moving & Storage", value: "moving_storage" },
  { label: "Multi‑Level Marketing", value: "multi_level_marketing" },
  { label: "Museums & Art Galleries", value: "museums_art_galleries" },
  {
    label: "Music Stores & Musical Instruments",
    value: "music_stores_musical_instruments",
  },
  { label: "News Dealers & Newsstands", value: "news_dealers_newsstands" },
  { label: "Non‑Profit", value: "non_profit" },
  { label: "Office Supplies", value: "office_supplies" },
  { label: "Oil & Gas", value: "oil_gas" },
  { label: "Parking Lots & Garages", value: "parking_lots_garages" },
  { label: "Pharmacies", value: "pharmacies" },
  { label: "Photography Studios", value: "photography_studios" },
  {
    label: "Postal Services (Government Only)",
    value: "postal_services_government_only",
  },
  { label: "Printing & Publishing", value: "printing_publishing" },
  { label: "Professional Services", value: "professional_services" },
  { label: "Public Utilities", value: "public_utilities" },
  { label: "Real Estate", value: "real_estate" },
  { label: "Recreation Services", value: "recreation_services" },
  { label: "Religious Organizations", value: "religious_organizations" },
  { label: "Restaurants", value: "restaurants" },
  { label: "Retail", value: "retail" },
  { label: "Schools", value: "schools" },
  { label: "Secretarial Support", value: "secretarial_support" },
  { label: "Security Services", value: "security_services" },
  { label: "Service Stations", value: "service_stations" },
  { label: "Shopping Centers & Malls", value: "shopping_centers_malls" },
  { label: "Social & Social Services", value: "social_social_services" },
  { label: "Sporting Goods Stores", value: "sporting_goods_stores" },
  { label: "Sports & Recreation", value: "sports_recreation" },
  { label: "Tax Preparation", value: "tax_preparation" },
  { label: "Telecommunication Services", value: "telecommunication_services" },
  { label: "Tobacco & Vaping", value: "tobacco_vaping" },
  { label: "Transportation", value: "transportation" },
  { label: "Travel Agencies", value: "travel_agencies" },
  { label: "Truck Stops", value: "truck_stops" },
  { label: "Utilities", value: "utilities" },
  { label: "Variety Stores", value: "variety_stores" },
  { label: "Veterinary Services", value: "veterinary_services" },
  { label: "Wholesale", value: "wholesale" },
];

export default function MerchantFormScreen() {
  const router = useRouter();
  const { colors, styles: themeStyles } = useTheme();
  const { country: userCountry } = useSettingsStore();
  const params = useLocalSearchParams<{
    id?: string;
    name?: string;
    alternative_names?: string;
    domain?: string;
    industry_type?: string;
    country_code?: string;
    tax_registration_id?: string;
    merchant_logo?: string;
    locations?: string;
  }>();

  // --- Merchant fields ---
  const [name, setName] = useState(params.name || "");
  const [alternativeNames, setAlternativeNames] = useState(
    params.alternative_names || "",
  );
  const [domain, setDomain] = useState(params.domain || "");
  const [industryType, setIndustryType] = useState(params.industry_type || "");
  const [countryCode, setCountryCode] = useState(
    params.country_code || userCountry || "",
  );
  const [taxRegistrationId, setTaxRegistrationId] = useState(
    params.tax_registration_id || "",
  );
  const [logo, setLogo] = useState<ReceiptFile | null>(
    params.merchant_logo
      ? { uri: params.merchant_logo, type: "image/jpeg", name: "logo" }
      : null,
  );
  const [locations, setLocations] = useState<Location[]>(
    params.locations ? JSON.parse(params.locations) : [],
  );
  const [saving, setSaving] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);

  // --- Modal states ---
  const [industryModalVisible, setIndustryModalVisible] = useState(false);
  const [countryModalVisible, setCountryModalVisible] = useState(false);

  // --- Logo handlers ---
  const handleLogoSelected = (file: ReceiptFile) => {
    setLogo(file);
  };

  const handleRemoveLogo = () => {
    setLogo(null);
  };

  const handlePreviewLogo = () => {
    if (logo) setPreviewVisible(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert("Error", "Merchant name is required");
      return;
    }

    setSaving(true);
    try {
      const merchantData = {
        id: params.id,
        name: name.trim(),
        alternative_names: alternativeNames.trim() || null,
        domain: domain.trim() || null,
        merchant_logo: logo?.uri || null,
        industry_type: industryType.trim() || null,
        country_code: countryCode.trim() || null,
        tax_registration_id: taxRegistrationId.trim() || null,
        locations: locations.map((loc) => ({
          location_address: loc.location_address || "",
          city: loc.city || "",
          province: loc.province || null,
          country_code: loc.country_code || "",
          zip: loc.zip || "",
          external_place_id: loc.id, // Use OSM place_id as external_place_id
          latitude: loc.latitude || null,
          longitude: loc.longitude || null,
        })),
      };

      if (params.id) {
        // await updateMerchantById(params.id, merchantData);
        console.warn("updateMerchantById not implemented yet");
      } else {
        await createMerchant(merchantData);
      }

      Alert.alert("Success", "Merchant saved", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Failed to save merchant");
    } finally {
      setSaving(false);
    }
  };

  const getCountryName = (code: string) => {
    if (!code) return "Select country";
    const name = countries.getName(code, "en");
    return name ? `${name} (${code})` : code;
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView style={[themeStyles.container, styles.container]}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[themeStyles.title, styles.title]}>
            {params.id ? "Edit Merchant" : "New Merchant"}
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
                source={{ uri: logo.uri }}
                style={styles.imagePreview}
                resizeMode="contain"
              />
              <TouchableOpacity
                onPress={handleRemoveLogo}
                style={styles.removeFile}
              >
                <Ionicons name="close-circle" size={24} color={colors.error} />
              </TouchableOpacity>
            </TouchableOpacity>
          ) : (
            <GalleryButton onFileSelected={handleLogoSelected} />
          )}
        </View>

        {/* Basic info */}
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
        />

        <Text style={[styles.inputLabel, { color: colors.text }]}>
          Alternative names
        </Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.surfaceLight, color: colors.text },
          ]}
          placeholder="comma‑separated, e.g., Starbucks Coffee, Starbucks Corp."
          placeholderTextColor={colors.textMuted}
          value={alternativeNames}
          onChangeText={setAlternativeNames}
        />

        <Text style={[styles.inputLabel, { color: colors.text }]}>Domain</Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.surfaceLight, color: colors.text },
          ]}
          placeholder="e.g., starbucks.com"
          placeholderTextColor={colors.textMuted}
          value={domain}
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
          onChangeText={setTaxRegistrationId}
        />

        <LocationPicker
          locations={locations}
          onLocationsChange={setLocations}
          countryCode={countryCode}
        />

        <TouchableOpacity
          style={[styles.saveButton, { backgroundColor: colors.accent }]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={[styles.saveButtonText, { color: colors.text }]}>
            {saving ? "Saving..." : "Save Merchant"}
          </Text>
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
});
