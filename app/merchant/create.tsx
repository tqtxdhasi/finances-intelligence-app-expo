// app/merchant/create.tsx
import MerchantForm from "@/components/data/merchants/MerchantForm";
import {
  createMerchant,
  merchantResultKey,
} from "@/hooks/merchant/createMerchant";
import type { CreateMerchantDTO } from "@/types/merchant";
import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Alert } from "react-native";

export default function CreateMerchantScreen() {
  const router = useRouter();

  const client = useQueryClient();
  const { picker, initialName, initialLocationQuery } = useLocalSearchParams<{
    picker?: string;
    initialName?: string;
    initialLocationQuery?: string;
  }>();

  const handleSubmit = async (data: CreateMerchantDTO) => {
    try {
      const merchant = await createMerchant(data);
      void client.invalidateQueries({ queryKey: ["merchants"] });
      if (picker) {
        client.setQueryData(merchantResultKey(picker), merchant);
        router.back();
        return;
      }
      Alert.alert("Success", "Merchant created", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (error) {
      Alert.alert("Error", "Failed to create merchant");
    }
  };

  return (
    <MerchantForm
      initialData={{ name: initialName }}
      initialLocationQuery={initialLocationQuery}
      submitLabel="Create Merchant"
      onSubmit={handleSubmit}
    />
  );
}
