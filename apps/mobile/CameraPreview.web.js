import React, { useEffect, useRef } from "react";
import {
  BarcodeFormat,
  BinaryBitmap,
  DecodeHintType,
  HybridBinarizer,
  MultiFormatReader,
  RGBLuminanceSource,
} from "@zxing/library";

function makeDecoder() {
  const reader = new MultiFormatReader();
  reader.setHints(
    new Map([
      [
        DecodeHintType.POSSIBLE_FORMATS,
        [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A],
      ],
    ]),
  );
  // Only process a horizontal strip through the centre of the viewfinder.
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const h = (canvas.height = 96);
  return (video) => {
    const w = Math.min(1280, video.videoWidth);
    if (!w || video.readyState < 2) return;
    if (canvas.width !== w) canvas.width = w;
    ctx.drawImage(
      video,
      0,
      (video.videoHeight - h) / 2,
      video.videoWidth,
      h,
      0,
      0,
      w,
      h,
    );
    const pixels = ctx.getImageData(0, 0, w, h).data;
    const gray = new Uint8ClampedArray(w * h);
    for (let i = 0, j = 0; i < gray.length; i++, j += 4)
      gray[i] = (pixels[j] + 2 * pixels[j + 1] + pixels[j + 2]) >> 2;
    const source = new RGBLuminanceSource(gray, w, h);
    try {
      return reader
        .decodeWithState(new BinaryBitmap(new HybridBinarizer(source)))
        .getText();
    } catch (error) {
      if (error.getKind?.() !== "NotFoundException") throw error;
    }
  };
}

export default function CameraPreview({ onCode, onError }) {
  const ref = useRef(null);
  useEffect(() => {
    const video = ref.current;
    let stream,
      timer,
      closed = false;
    function stop() {
      closed = true;
      clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
    }
    async function start() {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
      });
      if (closed) return stop();
      video.srcObject = stream;
      await video.play();
      if (closed) return;
      const decode = makeDecoder();
      timer = setInterval(() => {
        try {
          const code = decode(video);
          if (code) onCode(code);
        } catch {
          stop();
          onError();
        }
      }, 180);
    }
    start().catch(() => {
      if (!closed) onError();
    });
    return stop;
  }, [onCode, onError]);
  return (
    <video
      ref={ref}
      autoPlay
      muted
      playsInline
      style={{ width: "100%", height: "100%", objectFit: "cover" }}
    />
  );
}
