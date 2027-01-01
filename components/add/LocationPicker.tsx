import { Location } from "@/types/data";
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

// Debounce helper (can be moved to a shared hooks file)
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

// Convert Nominatim result to our Location shape
function parseNominatimResult(item: any): Location {
  const address = item.address || {};
  return {
    id: `temp_${Date.now()}_${Math.random()}`,
    location_address: item.display_name,
    city: address.city || address.town || address.village || "",
    province: address.state || null,
    country_code: address.country_code?.toUpperCase() || "",
    zip: address.postcode || "",
    external_place_id: item.place_id?.toString() || null,
    latitude: parseFloat(item.lat),
    longitude: parseFloat(item.lon),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

interface LocationPickerProps {
  initialQuery?: string;
  locations: Location[];
  onLocationsChange: (newLocations: Location[]) => void;
  countryCode: string; // used to bias search results
}

export default function LocationPicker({
  initialQuery = "",
  locations,
  onLocationsChange,
  countryCode,
}: LocationPickerProps) {
  const { colors, styles: themeStyles } = useTheme();

  const [searchQuery, setSearchQuery] = useState(initialQuery.trim());
  const [results, setResults] = useState<Location[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const debouncedQuery = useDebounce(searchQuery, 500);

  // Perform search when debounced query changes
  useEffect(() => {
    const searchLocations = async () => {
      if (!debouncedQuery.trim()) {
        setResults([]);
        setError(null);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        let localResults: Location[] = [];
        // Country‑biased search
        if (countryCode) {
          const localUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
            debouncedQuery,
          )}&countrycodes=${countryCode}&limit=5&addressdetails=1`;
          const localRes = await fetch(localUrl, {
            headers: { "User-Agent": "ReceiptApp/1.0" },
          });
          if (localRes.ok) {
            const localData = await localRes.json();
            localResults = localData.map(parseNominatimResult);
          }
        }

        // International fallback
        const internationalUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          debouncedQuery,
        )}&limit=5&addressdetails=1`;
        const internationalRes = await fetch(internationalUrl, {
          headers: { "User-Agent": "ReceiptApp/1.0" },
        });
        if (!internationalRes.ok) throw new Error("Failed to fetch results");

        const internationalData = await internationalRes.json();
        const internationalResults =
          internationalData.map(parseNominatimResult);

        // Merge: local first, then international, avoiding duplicates by id
        const merged = [...localResults];
        for (const item of internationalResults) {
          if (!merged.some((m) => m.id === item.id)) {
            merged.push(item);
          }
        }

        // Sort: matching country first
        if (countryCode) {
          merged.sort((a, b) => {
            const aMatches = a.country_code === countryCode;
            const bMatches = b.country_code === countryCode;
            if (aMatches && !bMatches) return -1;
            if (!aMatches && bMatches) return 1;
            return 0;
          });
        }

        setResults(merged);
      } catch (err) {
        console.error("Location search error:", err);
        setError("Unable to search. Please try again.");
        setResults([]);
      } finally {
        setLoading(false);
      }
    };

    searchLocations();
  }, [debouncedQuery, countryCode]);

  const addLocation = (location: Location) => {
    if (!locations.some((loc) => loc.id === location.id)) {
      onLocationsChange([...locations, location]);
    }
    setSearchQuery("");
    setResults([]);
  };

  const removeLocation = (id: string) => {
    onLocationsChange(locations.filter((loc) => loc.id !== id));
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.inputLabel, { color: colors.text }]}>Locations</Text>

      {/* Search Input */}
      <TextInput
        style={[
          styles.input,
          { backgroundColor: colors.surfaceLight, color: colors.text },
        ]}
        placeholder="Search for a location..."
        placeholderTextColor={colors.textMuted}
        value={searchQuery}
        onChangeText={setSearchQuery}
      />

      {/* Status indicators */}
      {loading && (
        <View style={styles.searchStatusContainer}>
          <ActivityIndicator size="small" color={colors.accent} />
          <Text style={[styles.searchStatusText, { color: colors.text }]}>
            Searching...
          </Text>
        </View>
      )}

      {error && (
        <View style={styles.searchStatusContainer}>
          <Text style={[styles.searchStatusText, { color: colors.error }]}>
            {error}
          </Text>
        </View>
      )}

      {/* Search Results */}
      {results.length > 0 && (
        <View
          style={[
            styles.resultsContainer,
            { backgroundColor: colors.surfaceLight },
          ]}
        >
          {results.map((result) => (
            <TouchableOpacity
              key={result.id}
              style={[styles.resultItem, { borderBottomColor: colors.border }]}
              onPress={() => addLocation(result)}
            >
              <Text style={[styles.resultName, { color: colors.text }]}>
                {result.location_address}
              </Text>
              <Text
                style={[styles.resultAddress, { color: colors.textMuted }]}
                numberOfLines={1}
              >
                {result.location_address}
              </Text>
              {result.city && result.country_code && (
                <Text
                  style={[styles.resultDetail, { color: colors.textMuted }]}
                >
                  {[result.city, result.country_code]
                    .filter(Boolean)
                    .join(", ")}
                </Text>
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Selected Locations */}
      {locations.length > 0 && (
        <View style={styles.locationsList}>
          {locations.map((location) => (
            <View
              key={location.id}
              style={[
                styles.locationItem,
                { backgroundColor: colors.surfaceLight },
              ]}
            >
              <View style={styles.locationInfo}>
                <Text style={[styles.locationName, { color: colors.text }]}>
                  {location.location_address}
                </Text>
                <Text
                  style={[styles.locationAddress, { color: colors.textMuted }]}
                  numberOfLines={1}
                >
                  {location.location_address}
                </Text>
                {location.city && location.country_code && (
                  <Text
                    style={[styles.locationDetail, { color: colors.textMuted }]}
                  >
                    {[location.city, location.country_code]
                      .filter(Boolean)
                      .join(", ")}
                  </Text>
                )}
              </View>
              <TouchableOpacity
                onPress={() => removeLocation(location.id)}
                style={styles.removeButton}
              >
                <Ionicons name="trash-outline" size={20} color={colors.error} />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
  },
  inputLabel: {
    fontSize: 14,
    marginBottom: 8,
    marginTop: 12,
  },
  input: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  searchStatusContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    gap: 8,
  },
  searchStatusText: {
    fontSize: 14,
  },
  resultsContainer: {
    marginTop: 8,
    marginBottom: 8,
    borderRadius: 8,
    overflow: "hidden",
  },
  resultItem: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  resultName: {
    fontSize: 16,
    fontWeight: "500",
  },
  resultAddress: {
    fontSize: 12,
    marginTop: 2,
  },
  resultDetail: {
    fontSize: 10,
    marginTop: 2,
  },
  locationsList: {
    marginTop: 12,
  },
  locationItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  locationInfo: {
    flex: 1,
  },
  locationName: {
    fontSize: 16,
    fontWeight: "500",
  },
  locationAddress: {
    fontSize: 12,
    marginTop: 2,
  },
  locationDetail: {
    fontSize: 10,
    marginTop: 2,
  },
  removeButton: {
    padding: 4,
  },
});
