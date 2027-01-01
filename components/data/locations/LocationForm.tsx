// components/data/locations/LocationForm.tsx
import type { CreateLocationDTO } from "@/hooks/location/createLocation";
import { useSettingsStore } from "@/stores/settingsStore";
import type { Location } from "@/types/data";
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import LocationMap from "./LocationMap";
import { executeQuery } from "@/hooks/executeQuery";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

interface Props {
  merchantId?: string;
  onReuse: (location: Location) => void;
  initialQuery?: string;
  initialData?: Partial<Location>;
  countryCode?: string;
  submitLabel: string;
  onSubmit: (data: CreateLocationDTO) => Promise<void>;
}

const radians = Math.PI / 180;
function distanceMeters(lat: number, lon: number, branch: Location) {
  const dLat = (branch.latitude! - lat) * radians;
  const dLon = (branch.longitude! - lon) * radians;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat * radians) *
    Math.cos(branch.latitude! * radians) * Math.sin(dLon / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

let lastLookup = 0;
async function lookup(endpoint: string, params: URLSearchParams) {
  if (Date.now() - lastLookup < 1100) throw Error("Please try again in a moment.");
  lastLookup = Date.now();
  params.set("format", "jsonv2");
  params.set("addressdetails", "1");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch("https://nominatim.openstreetmap.org/" + endpoint + "?" + params, {
      signal: controller.signal, headers: { "User-Agent": "ReceiptLab-LocationPicker/1.0" },
    });
    if (!response.ok) throw Error("Address lookup unavailable.");
    return await response.json();
  } finally { clearTimeout(timeout); }
}

const num = (s: string) => {
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
};

function parseNominatim(item: any): Location {
  const a = item.address || {};
  return {
    id: `temp_${Date.now()}_${Math.random()}`,
    location_address: item.display_name,
    city: a.city || a.town || a.village || "",
    province: a.state || null,
    country_code: (a.country_code || "").toUpperCase(),
    zip: a.postcode || "",
    external_place_id: item.place_id?.toString() || null,
    latitude: num(item.lat),
    longitude: num(item.lon),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export default function LocationForm({
  merchantId, onReuse,
  initialQuery = "",
  initialData = {},
  countryCode: propCountry,
  submitLabel,
  onSubmit,
}: Props) {
  const router = useRouter();
  const { colors, styles: themeStyles } = useTheme();
  const { country: userCountry } = useSettingsStore();
  const countryCode = propCountry ?? userCountry ?? "";

  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<Location[]>([]);
  const [searching, setSearching] = useState(false);

  const [address, setAddress] = useState(initialData.location_address ?? "");
  const [city, setCity] = useState(initialData.city ?? "");
  const [province, setProvince] = useState(initialData.province ?? "");
  const [zip, setZip] = useState(initialData.zip ?? "");
  const [country, setCountry] = useState(
    initialData.country_code ?? countryCode,
  );
  const [placeId, setPlaceId] = useState<string | null>(
    initialData.external_place_id ?? null,
  );
  const [lat, setLat] = useState<number | null>(initialData.latitude ?? null);
  const [lon, setLon] = useState<number | null>(initialData.longitude ?? null);
  const [saving, setSaving] = useState(false);

  const [mapOpen, setMapOpen] = useState(false);
  const [nearby, setNearby] = useState<{location: Location; meters: number}[]>([]);
  const [notice, setNotice] = useState("");
  const busy = useRef(false);

  const search = async () => {
    if (!query.trim() || busy.current) return;
    Keyboard.dismiss();
    busy.current = true;
    setSearching(true);
    setMapOpen(false);
    setResults([]);
    setNotice("");
    try {
      const params = new URLSearchParams({ q: query.trim(), limit: "5" });
      if (countryCode) params.set("countrycodes", countryCode.toLowerCase());
      const matches: Location[] = (await lookup("search", params)).map(parseNominatim);
      setResults(matches);
      if (!matches.length) setNotice("No matching addresses.");
    } catch { setNotice("Search unavailable. Try again or enter the address."); }
    finally { busy.current = false; setSearching(false); }
  };

  const confirmPin = async (latitude: number, longitude: number) => {
    if (busy.current) return;
    busy.current = true;
    setMapOpen(false);
    setSearching(true);
    setResults([]);
    setNearby([]);
    setNotice("");
    setLat(latitude);
    setLon(longitude);
    setPlaceId(null);
    const messages: string[] = [];
    try {
      await Promise.all([
        (async () => {
          try {
            const result = await lookup("reverse", new URLSearchParams({lat:String(latitude), lon:String(longitude), zoom:"18"}));
            if (!result.display_name) throw Error();
            const match = parseNominatim(result);
            setAddress(match.location_address); setCity(match.city); setProvince(match.province ?? "");
            setZip(match.zip); setCountry(match.country_code); setPlaceId(match.external_place_id ?? null);
          } catch { messages.push("Pin selected. Check or enter the address below."); }
        })(),
        (async () => {
          if (!merchantId) return;
          try {
            const rows: Location[] = await executeQuery(
              "SELECT l.* FROM locations l JOIN merchant_locations ml ON ml.location_id=l.id WHERE ml.merchant_id=? AND l.latitude BETWEEN ? AND ? AND l.longitude IS NOT NULL",
              [merchantId, latitude - 0.01, latitude + 0.01]);
            setNearby(rows.map(location=>({location, meters:distanceMeters(latitude,longitude,location)}))
              .filter(row=>row.meters<=1000).sort((a,b)=>a.meters-b.meters).slice(0,5));
          } catch { messages.push("Couldn’t load saved branches."); }
        })()
      ]);
      setNotice(messages.join(" "));
    } finally { busy.current=false; setSearching(false); }
  };

  const pick = (loc: Location) => {
    setNearby([]);
    setNotice("");
    setAddress(loc.location_address);
    setCity(loc.city);
    setProvince(loc.province ?? "");
    setZip(loc.zip);
    setCountry(loc.country_code);
    setPlaceId(loc.external_place_id ?? null);
    setLat(loc.latitude ?? null);
    setLon(loc.longitude ?? null);
    setResults([]);
    setQuery(loc.location_address);
  };

  const handleSave = async () => {
    if (!address.trim()) {
      Alert.alert("Error", "Address is required");
      return;
    }
    setSaving(true);
    try {
      await onSubmit({
        location_address: address.trim(),
        city: city.trim(),
        province: province.trim() || null,
        country_code: country.trim(),
        zip: zip.trim(),
        external_place_id: placeId,
        latitude: lat,
        longitude: lon,
      });
    } catch {
      Alert.alert("Error", "Failed to save location");
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        style={[themeStyles.container, styles.container]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[themeStyles.title, styles.title]}>New Location</Text>
          <View style={{ width: 40 }} />
        </View>

        <Text style={[styles.label, { color: colors.text }]}>
          Search address
        </Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.surfaceLight, color: colors.text },
          ]}
          placeholder="e.g., Lidl Nowy Świat"
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={value => { setQuery(value); setResults([]); setNotice(""); }}
          returnKeyType="search"
          onSubmitEditing={search}
          editable={!saving && !searching}
        />

        <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
          <TouchableOpacity disabled={saving || searching || !query.trim()} onPress={search} style={[styles.action, {backgroundColor:colors.surfaceLight, opacity:query.trim()?1:0.55}]}>
            <Ionicons name="search-outline" size={18} color={colors.accent}/>
            <Text style={{ color: colors.accent }}>Search</Text>
          </TouchableOpacity>
          <TouchableOpacity disabled={saving || searching} onPress={() => {
            Keyboard.dismiss(); setResults([]); setMapOpen(!mapOpen);
          }} style={[styles.action, {backgroundColor:colors.accentLight}]}>
            <Ionicons name="map-outline" size={18} color={colors.accent}/>
            <Text style={{ color: colors.accent }}>{mapOpen ? "Close map" : "Choose on map"}</Text>
          </TouchableOpacity>
        </View>
        {mapOpen && <LocationMap lat={lat} lon={lon} country={country} onPin={confirmPin} />}
        {!!notice && <Text style={{color:colors.textSecondary}}>{notice}</Text>}
        {nearby.length > 0 && <>
          <Text style={[styles.label,{color:colors.text}]}>Use a saved branch nearby</Text>
          {nearby.map(({location,meters})=><TouchableOpacity key={location.id} disabled={saving || searching}
            onPress={()=>onReuse(location)} style={[styles.resultItem,{borderColor:colors.border}]}>
            <Text style={{color:colors.accent}}>{location.location_address}</Text>
            <Text style={{color:colors.textSecondary}}>{Math.round(meters)} m from pin</Text>
          </TouchableOpacity>)}
        </>}
        {(results.length > 0 || placeId) && <Text style={{color:colors.textSecondary,fontSize:12}}>© OpenStreetMap contributors</Text>}
        {searching && (
          <View style={styles.searchingRow}>
            <ActivityIndicator size="small" color={colors.accent} />
          </View>
        )}

        {results.length > 0 && (
          <View
            style={[styles.results, { backgroundColor: colors.surfaceLight }]}
          >
            {results.map((r) => (
              <TouchableOpacity
                key={r.id}
                style={[
                  styles.resultItem,
                  { borderBottomColor: colors.border },
                ]}
                onPress={() => pick(r)}
              >
                <Text
                  style={[styles.resultAddress, { color: colors.text }]}
                  numberOfLines={2}
                >
                  {r.location_address}
                </Text>
                {r.city && r.country_code && (
                  <Text
                    style={[styles.resultDetail, { color: colors.textMuted }]}
                  >
                    {[r.city, r.country_code].filter(Boolean).join(", ")}
                  </Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        <Text style={[styles.label, { color: colors.text }]}>Address *</Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.surfaceLight, color: colors.text },
          ]}
          value={address}
          onChangeText={setAddress}
          placeholder="Street address"
          placeholderTextColor={colors.textMuted}
          editable={!saving && !searching}
        />

        <Text style={[styles.label, { color: colors.text }]}>City</Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.surfaceLight, color: colors.text },
          ]}
          value={city}
          onChangeText={setCity}
          placeholder="City"
          placeholderTextColor={colors.textMuted}
          editable={!saving && !searching}
        />

        <Text style={[styles.label, { color: colors.text }]}>
          Province / Region
        </Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.surfaceLight, color: colors.text },
          ]}
          value={province}
          onChangeText={setProvince}
          placeholder="Province"
          placeholderTextColor={colors.textMuted}
          editable={!saving && !searching}
        />

        <Text style={[styles.label, { color: colors.text }]}>Postal Code</Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.surfaceLight, color: colors.text },
          ]}
          value={zip}
          onChangeText={setZip}
          placeholder="00-000"
          placeholderTextColor={colors.textMuted}
          editable={!saving && !searching}
        />

        <Text style={[styles.label, { color: colors.text }]}>Country Code</Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: colors.surfaceLight, color: colors.text },
          ]}
          value={country}
          onChangeText={setCountry}
          placeholder="PL"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="characters"
          editable={!saving && !searching}
        />

        <TouchableOpacity
          style={[styles.saveButton, { backgroundColor: colors.accent }]}
          onPress={handleSave}
          disabled={saving || searching}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={[styles.saveButtonText, { color: colors.text }]}>
              {submitLabel}
            </Text>
          )}
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  action: { flex: 1, flexDirection: "row", alignItems:"center", justifyContent:"center", gap: 6, borderRadius: 10, paddingVertical: 12 },
  container: { flex: 1, paddingHorizontal: 20 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
  },
  backButton: { width: 40 },
  title: { fontSize: 24, textAlign: "center" },
  label: { fontSize: 14, marginBottom: 8, marginTop: 12 },
  input: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  searchingRow: { paddingVertical: 12, alignItems: "center" },
  results: { borderRadius: 8, marginTop: 8, overflow: "hidden" },
  resultItem: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  resultAddress: { fontSize: 16, fontWeight: "500" },
  resultDetail: { fontSize: 12, marginTop: 2 },
  saveButton: {
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 24,
  },
  saveButtonText: { fontSize: 16, fontWeight: "bold" },
});
