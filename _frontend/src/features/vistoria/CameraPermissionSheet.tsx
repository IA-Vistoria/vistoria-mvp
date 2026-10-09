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
      className="camera-permission"
    >
      <div
        onClick={onDismiss}
        className="camera-permission__backdrop"
      />
      <div
        className="camera-permission__sheet"
      >
        <span className="camera-permission__icon" aria-hidden="true"><Camera size={22} /></span>
        <h2 id="camera-sheet-title">
          Posso usar a câmera?
        </h2>
        <p>
          Eu procuro sinais de fissura, umidade e outros problemas nas suas fotos. Elas são analisadas por um serviço
          de inteligência artificial e ficam guardadas na sua vistoria.
        </p>
        <div className="camera-permission__actions">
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
import { Camera } from "lucide-react";
