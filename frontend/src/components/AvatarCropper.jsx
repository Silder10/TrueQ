import { useEffect, useRef, useState, useLayoutEffect } from "react";
import "./AvatarCropper.css";

const OUTPUT_SIZE = 512;
const MIN_ZOOM = 1;
const MAX_ZOOM = 4; // Un poco más de margen para acercar

export function AvatarCropper({ file, onCancel, onConfirm }) {
  const [image, setImage] = useState(null);
  const [imgUrl, setImgUrl] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [stageSize, setStageSize] = useState(320); // Tamaño dinámico
  
  const dragStart = useRef(null);
  const stageRef = useRef(null);

  // 1. Cargar la imagen
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setImgUrl(url);

    const img = new Image();
    img.onload = () => setImage(img);
    img.src = url;

    return () => {
      URL.revokeObjectURL(url);
      setImgUrl(null);
    };
  }, [file]);

  // 2. Medir el contenedor real para evitar desajustes en móviles
  useLayoutEffect(() => {
    if (!stageRef.current) return;
    const observer = new ResizeObserver((entries) => {
      const { width } = entries[0].contentRect;
      setStageSize(width);
    });
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, []);

  // 3. Cálculos de escala y dimensiones
  const baseScale = image
    ? Math.max(stageSize / image.width, stageSize / image.height)
    : 1;
  const scale = baseScale * zoom;

  const drawW = image ? image.width * scale : stageSize;
  const drawH = image ? image.height * scale : stageSize;

  // 4. Límites de arrastre (para no dejar huecos)
  const clampOffset = (nextOffset, w, h) => {
    const maxX = Math.max(0, (w - stageSize) / 2);
    const maxY = Math.max(0, (h - stageSize) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, nextOffset.x)),
      y: Math.min(maxY, Math.max(-maxY, nextOffset.y)),
    };
  };

  useEffect(() => {
    setOffset((prev) => clampOffset(prev, drawW, drawH));
  }, [zoom, drawW, drawH, stageSize]);

  // 5. Eventos de arrastre
  const onPointerDown = (e) => {
    e.preventDefault();
    setDragging(true);
    dragStart.current = {
      x: e.clientX,
      y: e.clientY,
      offsetX: offset.x,
      offsetY: offset.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e) => {
    if (!dragging || !dragStart.current) return;
    const next = {
      x: dragStart.current.offsetX + (e.clientX - dragStart.current.x),
      y: dragStart.current.offsetY + (e.clientY - dragStart.current.y),
    };
    setOffset(clampOffset(next, drawW, drawH));
  };

  const onPointerUp = (e) => {
    setDragging(false);
    dragStart.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // noop
    }
  };

  // 6. Generar imagen recortada
  const handleConfirm = () => {
    if (!image) return;

    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

    const imgLeft = (stageSize - drawW) / 2 + offset.x;
    const imgTop = (stageSize - drawH) / 2 + offset.y;

    const sx = (0 - imgLeft) / scale;
    const sy = (0 - imgTop) / scale;
    const sw = stageSize / scale;
    const sh = stageSize / scale;

    ctx.drawImage(image, sx, sy, sw, sh, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const croppedFile = new File([blob], "avatar.jpg", {
          type: "image/jpeg",
          lastModified: Date.now(),
        });
        onConfirm({
          file: croppedFile,
          focus: {
            x: (stageSize / 2 - imgLeft) / drawW,
            y: (stageSize / 2 - imgTop) / drawH,
          },
        });
      },
      "image/jpeg",
      0.92
    );
  };

  return (
    <div className="cropper-overlay" role="dialog" aria-modal="true">
      <div className="cropper-dialog">
        <div className="cropper-head">
          <h2>Editar foto de perfil</h2>
          <button
            type="button"
            className="cropper-close"
            onClick={onCancel}
            aria-label="Cancelar"
          >
            ✕
          </button>
        </div>

        {/* Quitamos el width fijo y dejamos que el CSS lo maneje (aspect-ratio 1:1) */}
        <div
          ref={stageRef}
          className={`cropper-stage ${dragging ? "is-dragging" : ""}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {image && imgUrl ? (
            <img
              src={imgUrl}
              alt=""
              draggable={false}
              className="cropper-image"
              style={{
                width: drawW,
                height: drawH,
                left: (stageSize - drawW) / 2 + offset.x,
                top: (stageSize - drawH) / 2 + offset.y,
              }}
            />
          ) : (
            <div className="cropper-loading">Cargando imagen…</div>
          )}
          <div className="cropper-mask" aria-hidden="true" />
        </div>

        <div className="cropper-controls">
          <label htmlFor="zoom">Zoom</label>
          <input
            id="zoom"
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step="0.01"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
          <span className="cropper-zoom-value">{zoom.toFixed(2)}×</span>
        </div>

        <div className="cropper-actions">
          <button type="button" className="btn btn-outline" onClick={onCancel}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary" onClick={handleConfirm}>
            Aplicar
          </button>
        </div>
      </div>
    </div>
  );
}