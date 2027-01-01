// app/location/create.tsx
import LocationForm from "@/components/data/locations/LocationForm";
import {
  createLocation,
  locationResultKey,
} from "@/hooks/location/createLocation";
import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Alert } from "react-native";

export default function CreateLocationScreen() {
  const router = useRouter();
  const client = useQueryClient();
  const { picker, merchantId, initialName, countryCode } =
    useLocalSearchParams<{
      picker?: string;
      merchantId?: string;
      initialName?: string;
      countryCode?: string;
    }>();

  const handleSubmit = async (data: any) => {
    if (!merchantId) {
      Alert.alert("Error", "Missing merchant");
      return;
    }
    try {
      const location = await createLocation(merchantId, data);
      void client.invalidateQueries({ queryKey: ["merchants"] });
      void client.invalidateQueries({ queryKey: ["merchant", merchantId] });
      if (picker) {
        client.setQueryData(locationResultKey(picker), location);
        router.back();
        return;
      }
      Alert.alert("Success", "Location added", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch {
      Alert.alert("Error", "Failed to create location");
    }
  };

  return (
    <LocationForm
      merchantId={merchantId}
      onReuse={(location) => {
        if (picker) client.setQueryData(locationResultKey(picker), location);
        router.back();
      }}
      initialQuery={initialName}
      countryCode={countryCode}
      submitLabel="Add Location"
      onSubmit={handleSubmit}
    />
  );
}
