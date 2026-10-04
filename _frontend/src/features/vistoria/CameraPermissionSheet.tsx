interface CameraPermissionSheetProps {
  onAllow: () => void;
  onDismiss: () => void;
}

export function CameraPermissionSheet({ onAllow, onDismiss }: CameraPermissionSheetProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-sheet-title"
      style={{ position: "fixed", inset: 0, zIndex: 30, display: "flex", alignItems: "flex-end" }}
    >
      <div
        onClick={onDismiss}
        style={{ position: "absolute", inset: 0, background: "rgba(15,23,41,.45)" }}
      />
      <div
        style={{
          position: "relative",
          width: "100%",
          background: "var(--surface)",
          borderRadius: "20px 20px 0 0",
          padding: "24px 22px 28px",
          boxShadow: "var(--shadow-sheet)",
        }}
      >
        <div className="brand-mark__symbol" aria-hidden="true">
          V
        </div>
        <h2 id="camera-sheet-title" style={{ marginTop: 14, fontSize: 19, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
          Posso usar a câmera?
        </h2>
        <p style={{ marginTop: 8, fontSize: 13.5, lineHeight: 1.6, color: "var(--text-secondary)" }}>
          É com a foto que eu detecto rachadura, mofo e infiltração. As imagens ficam só na sua vistoria e entram no
          relatório.
        </p>
        <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 8 }}>
          <button className="button button--primary" onClick={onAllow}>
            Permitir câmera
          </button>
          <button className="button button--ghost" onClick={onDismiss}>
            Agora não
          </button>
        </div>
      </div>
    </div>
  );
}
