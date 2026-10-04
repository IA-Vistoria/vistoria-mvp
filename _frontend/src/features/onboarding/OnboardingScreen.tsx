"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ONBOARDING_SLIDES } from "./slides";

export function OnboardingScreen() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const slide = ONBOARDING_SLIDES[step];
  const isLast = step === ONBOARDING_SLIDES.length - 1;

  function next() {
    if (isLast) {
      router.replace("/");
    } else {
      setStep((current) => current + 1);
    }
  }

  function skip() {
    router.replace("/");
  }

  return (
    <main className="screen screen--dark">
      <div
        className="screen__glow"
        style={{ width: 280, height: 280, background: "radial-gradient(circle, #2dd4bf, transparent 68%)", opacity: 0.55, top: -60, right: -70 }}
      />
      <div
        className="screen__glow"
        style={{ width: 300, height: 300, background: "radial-gradient(circle, #0f766e, transparent 68%)", opacity: 0.75, bottom: 60, left: -90, animationDuration: "11s" }}
      />

      <div style={{ position: "relative", flex: "0 0 auto", padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "var(--primary-glow)" }}>
          {slide.eyebrow}
        </span>
        <button
          onClick={skip}
          style={{ fontSize: 13, fontWeight: 600, color: "var(--dark-text-tertiary)", background: "none", border: "none" }}
        >
          Pular
        </button>
      </div>

      <div style={{ position: "relative", flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", justifyContent: "center", padding: "12px 24px" }}>
        <div
          style={{
            fontSize: 15,
            fontWeight: 700,
            color: "var(--ink)",
            background: "var(--primary-glow)",
            width: 38,
            height: 38,
            borderRadius: 12,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 22,
          }}
        >
          {step + 1}
        </div>
        <h1 style={{ fontSize: 32, fontWeight: 800, letterSpacing: "-0.035em", lineHeight: 1.08, color: "#fff" }}>
          {slide.title}
        </h1>
        <p style={{ marginTop: 16, fontSize: 15, lineHeight: 1.6, color: "var(--dark-text-secondary)" }}>
          {slide.body}
        </p>
        <p
          style={{
            marginTop: 26,
            borderTop: "1px solid rgba(255,255,255,.12)",
            paddingTop: 18,
            fontSize: 13,
            lineHeight: 1.6,
            color: "var(--dark-text-tertiary)",
          }}
        >
          {slide.foot}
        </p>
      </div>

      <div style={{ position: "relative", flex: "0 0 auto", padding: "18px 24px 26px", display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", gap: 6 }}>
          {ONBOARDING_SLIDES.map((item, index) => (
            <div
              key={item.title}
              style={{
                height: 4,
                width: 26,
                borderRadius: 99,
                background: index === step ? "var(--primary-glow)" : "rgba(255,255,255,.2)",
              }}
            />
          ))}
        </div>
        <button className="button button--on-dark" onClick={next}>
          {slide.cta}
        </button>
      </div>
    </main>
  );
}
