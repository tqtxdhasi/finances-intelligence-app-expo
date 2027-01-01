import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Linking,
  Platform,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { WebView } from "react-native-webview";

import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";

type Props = {
  lat: number | null;
  lon: number | null;
  country: string;
  onPin: (lat: number, lon: number) => void;
};

export default function LocationMap({ lat, lon, country, onPin }: Props) {
  const { colors } = useTheme();
  const [center, setCenter] = useState<[number, number] | null>(
    lat !== null && lon !== null ? [lat, lon] : null,
  );
  const [locating, setLocating] = useState(lat === null || lon === null);
  const [notice, setNotice] = useState("");
  const [permissionBlocked, setPermissionBlocked] = useState(false);
  const returningFromSettings = useRef(false);
  const request = useRef(0);
  const locate = useCallback(async (allowPrompt = true) => {
    const id = ++request.current;

    setLocating(true);
    setNotice("");
    setPermissionBlocked(false);

    let timeout: ReturnType<typeof setTimeout> | undefined;

    try {
      let permission = await Location.getForegroundPermissionsAsync();

      if (request.current !== id) return;

      if (!permission.granted && permission.canAskAgain && allowPrompt) {
        permission = await Location.requestForegroundPermissionsAsync();
      }

      if (request.current !== id) return;

      if (!permission.granted) {
        setPermissionBlocked(!permission.canAskAgain);

        setNotice(
          !permission.canAskAgain
            ? Platform.OS === "web"
              ? "Allow location access in your browser's site settings."
              : "Enable location access in your device settings."
            : "Location access denied. You can try again or choose manually.",
        );

        return;
      }

      timeout = setTimeout(() => {
        if (request.current !== id) return;

        request.current++;
        setLocating(false);
        setNotice("Location unavailable. Tap the map to choose a point.");
      }, 15000);

      const cached = await Location.getLastKnownPositionAsync({
        maxAge: 300000,
        requiredAccuracy: 500,
      });

      if (request.current !== id) return;

      const position =
        cached ??
        (await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }));

      if (request.current === id) {
        setCenter([position.coords.latitude, position.coords.longitude]);
      }
    } catch {
      if (request.current === id) {
        setNotice("Location unavailable. Tap the map to choose a point.");
      }
    } finally {
      if (timeout) clearTimeout(timeout);

      if (request.current === id) {
        setLocating(false);
      }
    }
  }, []);
  useEffect(() => {
    if (lat === null || lon === null) void locate();
    return () => {
      request.current++;
    };
  }, [lat, lon, locate]);
  const openLocationSettings = useCallback(async () => {
    if (Platform.OS === "web") {
      setNotice(
        "Open the site permissions next to your browser's address bar, allow Location, then tap My location again.",
      );
      return;
    }

    try {
      returningFromSettings.current = true;
      await Linking.openSettings();
    } catch {
      returningFromSettings.current = false;
      setNotice("Open your device settings and enable location access.");
    }
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") return;

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && returningFromSettings.current) {
        returningFromSettings.current = false;
        void locate(false);
      }
    });

    return () => subscription.remove();
  }, [locate]);
  const frame = useRef<HTMLIFrameElement>(null);
  const html = useMemo(() => {
    const accent = /^#[0-9a-f]{6}$/i.test(colors.accent)
      ? colors.accent
      : "#176bb2";
    const known = center !== null;
    const start =
      center ?? (country.toUpperCase() === "PL" ? [52, 19] : [25, 10]);
    return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>html,body,#map{height:100%;margin:0}#pin{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:500;pointer-events:none;color:${accent};text-shadow:0 0 3px white;font:bold 28px sans-serif}button{position:absolute;bottom:22px;left:50%;transform:translateX(-50%);z-index:600;padding:8px 14px;border:0;border-radius:20px;box-shadow:0 2px 6px #0005;font-weight:600;background:${accent};color:white}</style></head>
<body><div id="map">Loading map…</div><div id="pin">⌖</div><button disabled>Use this point</button>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin="anonymous"></script>
<script>
if(window.L){
 const map=L.map('map',{worldCopyJump:true}).setView(${JSON.stringify(start)},${known ? 17 : country.toUpperCase() === "PL" ? 6 : 2});
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap contributors</a>'}).addTo(map);
 document.getElementById('map').firstChild?.nodeType===3 && document.getElementById('map').firstChild.remove();
 map.on('click',e=>map.panTo(e.latlng,{animate:false}));
 const button=document.querySelector('button');button.disabled=false;
 button.onclick=()=>{const p=map.getCenter().wrap();const data=JSON.stringify([p.lat,p.lng]);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(data);else parent.postMessage(data,'*')};
}else document.getElementById('map').textContent='Map unavailable. Try address search.';
</script></body></html>`;
  }, [center, country, colors.accent]);
  function receive(data: string) {
    try {
      const pair = JSON.parse(data);
      if (
        Array.isArray(pair) &&
        pair.length === 2 &&
        pair.every(Number.isFinite) &&
        Math.abs(pair[0]) <= 90 &&
        Math.abs(pair[1]) <= 180
      )
        onPin(pair[0], pair[1]);
    } catch {
      /* Ignore unrelated messages. */
    }
  }
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const handle = (event: MessageEvent) => {
      if (event.source === frame.current?.contentWindow) receive(event.data);
    };
    window.addEventListener("message", handle);
    return () => window.removeEventListener("message", handle);
  });
  return (
    <View
      style={{
        marginVertical: 8,
        borderRadius: 14,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      <View
        style={{
          padding: 12,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text style={{ color: colors.text, fontWeight: "600" }}>
          Branch location
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => {
            if (locating) {
              request.current++;
              setLocating(false);
            } else void locate();
          }}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            padding: 5,
          }}
        >
          <Ionicons name="locate-outline" size={18} color={colors.accent} />
          <Text style={{ color: colors.accent }}>
            {locating ? "Choose manually" : "My location"}
          </Text>
        </TouchableOpacity>
      </View>
      {notice ? (
        <View
          style={{
            paddingHorizontal: 12,
            paddingBottom: 12,
            gap: 8,
          }}
        >
          <Text style={{ color: colors.textSecondary }}>{notice}</Text>

          {permissionBlocked && Platform.OS !== "web" && (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={openLocationSettings}
              style={{
                flexDirection: "row",
                alignItems: "center",
                alignSelf: "flex-start",
                gap: 6,
                paddingVertical: 8,
              }}
            >
              <Ionicons
                name="settings-outline"
                size={18}
                color={colors.accent}
              />
              <Text
                style={{
                  color: colors.accent,
                  fontWeight: "600",
                }}
              >
                Open settings
              </Text>
            </TouchableOpacity>
          )}
        </View>
      ) : null}
      <View style={{ height: 320 }}>
        {locating ? (
          <View
            style={{
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <ActivityIndicator color={colors.accent} />
            <Text style={{ color: colors.textSecondary }}>
              Finding your location…
            </Text>
          </View>
        ) : Platform.OS === "web" ? (
          <iframe
            ref={frame}
            title="Choose location"
            sandbox="allow-scripts allow-popups"
            srcDoc={html}
            style={{ width: "100%", height: "100%", border: 0 }}
          />
        ) : (
          <WebView
            originWhitelist={["*"]}
            source={{ html }}
            scrollEnabled={false}
            onMessage={(e) => receive(e.nativeEvent.data)}
          />
        )}
      </View>
    </View>
  );
}
