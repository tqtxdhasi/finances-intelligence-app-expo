import {imageSource} from "@/hooks/receipt/uploadReceipt";
import { useGetMerchantById } from "@/hooks/merchant/useGetMerchantById";
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

// Helper: format date with month name and seconds
const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

// Reusable info row component
const InfoRow = ({
  label,
  value,
  condition = true,
  labelColor,
  valueColor,
}: {
  label: string;
  value: string | number;
  condition?: boolean;
  labelColor?: string;
  valueColor?: string;
}) => {
  if (!condition) return null;
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.label, { color: labelColor || "#666" }]}>
        {label}:
      </Text>
      <Text style={[styles.value, { color: valueColor || "#000" }]}>
        {value}
      </Text>
    </View>
  );
};

export default function MerchantDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, theme, styles: themeStyles } = useTheme();

  // Destructure refetch and isRefetching for pull-to-refresh
  const {
    data: merchant,
    isLoading,
    error,
    refetch,
    isRefetching,
  } = useGetMerchantById(id);

  const handleEditPress = () => {
    router.push(`/merchant/edit/${id}`);
  };

  // Loading state (initial load)
  if (isLoading) {
    return (
      <View style={[themeStyles.container, styles.center]}>
        <Text style={{ color: colors.text }}>Loading...</Text>
      </View>
    );
  }

  // Error or not found
  if (error || !merchant) {
    return (
      <View style={[themeStyles.container, styles.center]}>
        <Text style={{ color: colors.text }}>
          {error ? "Error loading merchant" : "Merchant not found"}
        </Text>
      </View>
    );
  }

  // Format total spent (assuming amount is stored in cents)
  const formattedTotal = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(merchant.totalSpent / 100);

  // Configuration for basic info fields
  const basicInfoFields = [
    { label: "Name", key: "name", always: true },
    { label: "Also known as", key: "alternative_names" },
    { label: "Domain", key: "domain" },
    { label: "Industry", key: "industry_type" },
    { label: "Country", key: "country_code" },
    { label: "Tax ID", key: "tax_registration_id" },
  ];

  // Metadata fields with custom formatter
  const metadataFields = [
    { label: "Created", key: "created_at", formatter: formatDate },
    { label: "Last Updated", key: "updated_at", formatter: formatDate },
  ];

  const getValue = (key: string) => (merchant as any)[key];

  return (
    <View
      style={[themeStyles.container, { backgroundColor: colors.background }]}
    >
      {/* Custom Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.headerButton}
        >
          <Ionicons name="arrow-back" size={24} color={colors.accent} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          {merchant.name}
        </Text>
        <TouchableOpacity onPress={handleEditPress} style={styles.headerButton}>
          <Ionicons name="pencil" size={24} color={colors.accent} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={async () => {
              await refetch();
            }}
            colors={[colors.accent]}
            tintColor={colors.accent}
          />
        }
      >
        {/* Merchant Logo */}
        {merchant.merchant_logo && (
          <View style={styles.logoContainer}>
            <Image
              source={imageSource(merchant.merchant_logo)}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
        )}

        {/* Stats Card */}
        <View style={themeStyles.card}>
          <Text style={themeStyles.title}>Stats</Text>
          <InfoRow
            label="Receipts"
            value={merchant.receiptCount}
            labelColor={colors.textSecondary}
            valueColor={colors.text}
          />
          <InfoRow
            label="Total Spent"
            value={formattedTotal}
            labelColor={colors.textSecondary}
            valueColor={colors.text}
          />
        </View>

        {/* Basic Information */}
        <View style={themeStyles.card}>
          <Text style={themeStyles.title}>Basic Information</Text>
          {basicInfoFields.map((field) => {
            const value = getValue(field.key);
            const condition = field.always ? true : !!value;
            return (
              <InfoRow
                key={field.key}
                label={field.label}
                value={value ?? ""}
                condition={condition}
                labelColor={colors.textSecondary}
                valueColor={colors.text}
              />
            );
          })}
        </View>

        {/* Locations */}
        <View style={themeStyles.card}>
          <Text style={themeStyles.title}>Locations</Text>
          {merchant.locations && merchant.locations.length > 0 ? (
            merchant.locations.map((location, index) => (
              <View
                key={index}
                style={[
                  styles.locationItem,
                  { borderBottomColor: colors.border },
                ]}
              >
                <Text style={[styles.locationAddress, { color: colors.text }]}>
                  {location.location_address}
                </Text>
                <Text
                  style={[
                    styles.locationDetail,
                    { color: colors.textSecondary },
                  ]}
                >
                  {[location.city, location.province, location.zip]
                    .filter(Boolean)
                    .join(", ")}
                </Text>
                <Text
                  style={[
                    styles.locationDetail,
                    { color: colors.textSecondary },
                  ]}
                >
                  {location.country_code}
                </Text>
                {location.external_place_id && (
                  <Text
                    style={[
                      styles.locationDetail,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Place ID: {location.external_place_id}
                  </Text>
                )}
              </View>
            ))
          ) : (
            <Text style={[styles.noData, { color: colors.textSecondary }]}>
              No locations added yet.
            </Text>
          )}
        </View>

        {/* Metadata */}
        <View style={themeStyles.card}>
          {metadataFields.map((field) => {
            const rawValue = getValue(field.key);
            const value = field.formatter
              ? field.formatter(rawValue)
              : rawValue;
            return (
              <InfoRow
                key={field.key}
                label={field.label}
                value={value}
                condition={!!rawValue}
                labelColor={colors.textSecondary}
                valueColor={colors.text}
              />
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    flex: 1,
    textAlign: "center",
  },
  scrollView: {
    flex: 1,
    marginBottom: 24,
  },
  scrollContent: {
    paddingHorizontal: 12,
  },
  center: {
    justifyContent: "center",
    alignItems: "center",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
    paddingVertical: 4,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
  },
  value: {
    fontSize: 14,
    flex: 1,
    textAlign: "right",
  },
  locationItem: {
    paddingVertical: 8,
  },
  locationAddress: {
    fontSize: 14,
    marginBottom: 2,
  },
  locationDetail: {
    fontSize: 12,
    marginTop: 2,
  },
  noData: {
    fontSize: 14,
    fontStyle: "italic",
  },
  logoContainer: {
    alignItems: "center",
    marginVertical: 8,
  },
  logo: {
    width: "100%",
    height: 400,
    borderRadius: 8,
    backgroundColor: "#e1e1e1",
  },
});
