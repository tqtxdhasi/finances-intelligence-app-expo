// app/merchant/edit/[id].tsx
import MerchantForm from "@/components/data/merchants/MerchantForm";
import { updateMerchantById } from "@/hooks/merchant/updateMerchantById";
import { useGetMerchantById } from "@/hooks/merchant/useGetMerchantById";
import { useTheme } from "@/utils/theme";
import { router, useLocalSearchParams } from "expo-router";
import { Alert, Text, View } from "react-native";

export default function EditMerchantScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { data: merchant, isLoading, error } = useGetMerchantById(id);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Text style={{ color: colors.text }}>Loading...</Text>
      </View>
    );
  }

  if (error || !merchant) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Text style={{ color: colors.text }}>
          {error ? "Error loading merchant" : "Merchant not found"}
        </Text>
      </View>
    );
  }

  const handleSubmit = async (data: any) => {
    try {
      await updateMerchantById(id, data);
      Alert.alert("Success", "Merchant updated");
      router.back();
    } catch (error) {
      Alert.alert("Error", "Failed to update merchant");
    }
  };

  return (
    <MerchantForm
      initialData={merchant}
      initialLocations={merchant.locations}
      initialLogo={merchant.merchant_logo}
      submitLabel="Update Merchant"
      onSubmit={handleSubmit}
    />
  );
}
