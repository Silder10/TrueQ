import { useState } from "react";
import { Heart, MapPin, Package } from "lucide-react";
import { Link } from "react-router-dom";
import { api, uploadUrl } from "../api/client";
import "./ExchangeCard.css";

const CATEGORY_ICON = {
  Materiales: "🧱",
  Bienes: "📦",
  Servicios: "🛠",
};

export function ExchangeCard({ exchange, showFavorite = true }) {
  const [favorited, setFavorited] = useState(Boolean(exchange.favorited));
  const [busy, setBusy] = useState(false);
  const [favoriteError, setFavoriteError] = useState(null);
  const [imageFailed, setImageFailed] = useState(false);

  const toggleFavorite = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setBusy(true);
    setFavoriteError(null);
    try {
      const data = await api.post(`/api/favorites/${exchange.id}`);
      setFavorited(data.favorited);
    } catch (error) {
      setFavoriteError(error.message || "No se pudo actualizar el favorito.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="exchange-card">
      <Link to={`/exchanges/${exchange.id}`} className="exchange-card-main">
        <div className="exchange-card-image">
          {exchange.image && !imageFailed ? (
            <img
              src={uploadUrl(exchange.image)}
              alt={exchange.title}
              loading="lazy"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="exchange-card-image-placeholder" aria-hidden="true">
              <Package size={32} />
              <span>Imagen no disponible</span>
            </div>
          )}
          <span className="exchange-card-category-badge">
            {CATEGORY_ICON[exchange.category] || "🔁"} {exchange.category}
          </span>
        </div>
        <div className="exchange-card-body">
          <h3>{exchange.title}</h3>
          {favoriteError && (
            <span className="exchange-card-feedback" role="status">
              {favoriteError}
            </span>
          )}

          <div className="exchange-card-terms">
            <div>
              <span className="exchange-card-label">Ofrece</span>
              <span>{exchange.offers}</span>
            </div>
            <div>
              <span className="exchange-card-label">Busca</span>
              <span>{exchange.seeks}</span>
            </div>
          </div>

          <div className="exchange-card-footer">
            {exchange.distance_km != null ? (
              <span className="exchange-card-meta">
                <MapPin size={13} /> A {exchange.distance_km} km de ti
              </span>
            ) : (
              exchange.owner?.city && (
                <span className="exchange-card-meta">
                  <MapPin size={13} /> {exchange.owner.city}
                </span>
              )
            )}
            {exchange.owner && <span className="exchange-card-meta">👤 {exchange.owner.username}</span>}
          </div>
        </div>
      </Link>

      {showFavorite && (
        <button
          type="button"
          className={`favorite-btn ${favorited ? "favorite-btn-active" : ""}`}
          onClick={toggleFavorite}
          disabled={busy}
          aria-pressed={favorited}
          aria-label={favorited ? "Quitar de favoritos" : "Guardar en favoritos"}
        >
          {busy ? (
            <span className="spinner" aria-hidden="true" />
          ) : (
            <Heart size={18} fill={favorited ? "currentColor" : "none"} />
          )}
        </button>
      )}
    </article>
  );
}
