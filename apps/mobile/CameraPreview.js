import React, { useEffect, useRef } from "react";
import { CameraView, useCameraPermissions } from "expo-camera";

const settings = { barcodeTypes: ["ean13", "ean8", "upc_a"] };

export default function CameraPreview({ onCode, onError }) {
  const [permission, request] = useCameraPermissions();
  const requested = useRef(false);
  useEffect(() => {
    if (!permission || permission.granted) return;
    if (!permission.canAskAgain || requested.current) return onError();
    requested.current = true;
    request()
      .then((p) => {
        if (!p.granted) onError();
      })
      .catch(onError);
  }, [permission, request, onError]);
  if (!permission?.granted) return null;
  return (
    <CameraView
      style={{ flex: 1 }}
      facing="back"
      barcodeScannerSettings={settings}
      onBarcodeScanned={({ data }) => onCode(data)}
      onMountError={onError}
    />
  );
}
