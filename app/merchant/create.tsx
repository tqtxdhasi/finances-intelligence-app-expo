// app/merchant/create.tsx
import MerchantForm from "@/components/data/merchants/MerchantForm";
import { createMerchant } from "@/hooks/merchant/createMerchant";
import { useRouter } from "expo-router";
import { Alert } from "react-native";

export default function CreateMerchantScreen() {
  const router = useRouter();

  const handleSubmit = async (data: any) => {
    try {
      await createMerchant(data);
      Alert.alert("Success", "Merchant created", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (error) {
      Alert.alert("Error", "Failed to create merchant");
    }
  };

  return <MerchantForm submitLabel="Create Merchant" onSubmit={handleSubmit} />;
}
