import { Image } from "expo-image";
import Package from "lucide-react-native/icons/package";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Radius } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

type ProductThumbnailProps = {
  uri: string | null;
  size?: number;
  radius?: number;
  muted?: boolean;
};

export function ProductThumbnail({ uri, size = 56, radius = Radius.md, muted = false }: ProductThumbnailProps) {
  const colors = useThemeColors();
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const showImage = uri !== null && uri !== failedUri;

  return (
    <View
      style={[
        styles.box,
        { width: size, height: size, borderRadius: radius, backgroundColor: colors.accent, opacity: muted ? 0.6 : 1 },
      ]}
    >
      {showImage ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          recyclingKey={uri}
          accessibilityIgnoresInvertColors
          onError={() => setFailedUri(uri)}
        />
      ) : (
        <Package size={Math.round(size * 0.42)} color={colors.primary} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
});
