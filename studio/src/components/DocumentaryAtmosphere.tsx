import React from "react";

export const DocumentaryAtmosphere: React.FC<{ frame: number; energy: number }> = ({
  frame,
  energy,
}) => (
  <>
    <div
      style={{
        position: "absolute",
        inset: 0,
        background:
          "radial-gradient(ellipse at 50% 34%, rgba(52,48,41,0.42), transparent 58%), " +
          "linear-gradient(180deg, #0b0d10 0%, #111214 58%, #0b0d10 100%)",
      }}
    />
    <div
      style={{
        position: "absolute",
        inset: 0,
        background:
          "radial-gradient(ellipse at 50% 52%, transparent 36%, rgba(0,0,0,0.58) 100%)",
        pointerEvents: "none",
      }}
    />
    <div
      style={{
        position: "absolute",
        inset: 0,
        backgroundImage:
          "linear-gradient(rgba(232,228,220,0.025) 1px, transparent 1px), " +
          "linear-gradient(90deg, rgba(232,228,220,0.025) 1px, transparent 1px)",
        backgroundSize: "120px 120px",
        maskImage:
          "linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)",
        pointerEvents: "none",
      }}
    />
    <div
      style={{
        position: "absolute",
        inset: 0,
        background:
          `radial-gradient(ellipse at 50% 45%, rgba(217,119,6,${0.018 + energy * 0.055}), transparent 58%)`,
        pointerEvents: "none",
      }}
    />
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: 0.32,
        mixBlendMode: "soft-light",
        backgroundImage:
          "radial-gradient(rgba(232,228,220,0.12) 0.45px, transparent 0.8px), " +
          "radial-gradient(rgba(0,0,0,0.14) 0.55px, transparent 0.9px)",
        backgroundSize: "4px 4px, 5px 5px",
        backgroundPosition: `${frame % 4}px ${frame % 5}px, ${frame % 3}px ${frame % 4}px`,
        pointerEvents: "none",
      }}
    />
  </>
);
