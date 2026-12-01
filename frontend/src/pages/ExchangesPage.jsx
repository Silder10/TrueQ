import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Boxes, MapPin, Package, Plus, Search, SlidersHorizontal, Wrench, X } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/useAuth";
import { ExchangeCard } from "../components/ExchangeCard";
import "./ExchangesPage.css";

const CATEGORIES = [
  { value: "Materiales", icon: Boxes },
  { value: "Bienes", icon: Package },
  { value: "Servicios", icon: Wrench },
];

export function ExchangesPage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [nearby, setNearby] = useState(false);
  const [radiusKm, setRadiusKm] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const missingLocation = nearby && (user?.latitude == null || user?.longitude == null);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (category) params.set("category", category);

    if (nearby) {
      if (user?.latitude == null || user?.longitude == null) {
        return undefined;
      }
      params.set("nearby", "true");
      params.set("radius_km", String(radiusKm));
    }

    const timeout = setTimeout(() => {
      api
        .get(`/api/exchanges?${params.toString()}`)
        .then((data) => {
          if (!cancelled) setItems(data.items);
        })
        .catch((err) => {
          if (!cancelled) setError(err.message);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, search ? 300 : 0);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [search, category, nearby, radiusKm, refreshVersion, user?.latitude, user?.longitude]);

  const clearFilters = () => {
    setLoading(true);
    setError(null);
    setSearch("");
    setCategory("");
    setNearby(false);
    setRadiusKm(10);
  };

  const updateSearch = (value) => {
    setLoading(true);
    setError(null);
    setSearch(value);
  };

  const updateCategory = (value) => {
    setLoading(true);
    setError(null);
    setCategory(value);
  };

  const updateNearby = () => {
    setLoading(true);
    setError(null);
    setNearby((value) => !value);
  };

  const updateRadius = (value) => {
    setLoading(true);
    setError(null);
    setRadiusKm(Number(value));
  };

  const retrySearch = () => {
    setLoading(true);
    setError(null);
    setRefreshVersion((version) => version + 1);
  };

  const pageError = missingLocation
    ? "Para buscar intercambios cercanos, primero configura tu ubicación."
    : error;
  const isLoading = loading && !missingLocation;

  return (
    <div className="stack explore-page">
      <section className="explore-hero">
        <div className="explore-hero-copy">
          <div>
            <span className="explore-eyebrow">TrueQ · Intercambios</span>
            <h1>Hola, {user?.username} 👋</h1>
            <p>Encuentra algo que necesitas o descubre quién puede necesitar lo que tú tienes.</p>
          </div>
          <Link className="explore-publish-btn" to="/create-exchange">
            <Plus size={18} />
            Publicar intercambio
          </Link>
        </div>
        <label className="search-bar" htmlFor="exchange-search">
          <Search size={20} aria-hidden="true" />
          <input
            id="exchange-search"
            type="search"
            placeholder="¿Qué estás buscando intercambiar?"
            value={search}
            onChange={(e) => updateSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="search-clear"
              onClick={() => updateSearch("")}
              aria-label="Limpiar búsqueda"
            >
              <X size={17} />
            </button>
          )}
        </label>

        <div className="category-row">
          <button
            type="button"
            className={`chip ${category === "" ? "chip-active" : ""}`}
            onClick={() => updateCategory("")}
            aria-pressed={category === ""}
          >
            Todas
          </button>
          {CATEGORIES.map(({ value, icon: Icon }) => (
            <button
              type="button"
              key={value}
              className={`chip ${category === value ? "chip-active" : ""}`}
              onClick={() => updateCategory(value)}
              aria-pressed={category === value}
            >
              <Icon size={15} /> {value}
            </button>
          ))}
          <button
            type="button"
            className={`chip ${nearby ? "chip-active" : ""}`}
            onClick={updateNearby}
            aria-pressed={nearby}
          >
            <MapPin size={15} /> Cerca de mí
          </button>
        </div>

        {nearby && (
          <div className="radius-control">
            <label htmlFor="radius-range">
              <SlidersHorizontal size={16} aria-hidden="true" />
              Radio de búsqueda
              <output htmlFor="radius-range">{radiusKm} km</output>
            </label>
            <input
              id="radius-range"
              type="range"
              min={1}
              max={200}
              step={1}
              value={radiusKm}
              onChange={(e) => updateRadius(e.target.value)}
            />
            <span className="radius-limits" aria-hidden="true">
              <span>1 km</span>
              <span>200 km</span>
            </span>
          </div>
        )}
      </section>

      {pageError && (
        <div className="banner banner-error explore-error" role="alert">
          <span>{pageError}</span>
          {missingLocation ? (
            <Link to="/settings" className="btn btn-outline">
              Configurar ubicación
            </Link>
          ) : (
            <button
              type="button"
              className="btn btn-outline"
              onClick={retrySearch}
            >
              Reintentar
            </button>
          )}
        </div>
      )}

      {!isLoading && !pageError && items.length > 0 && (
        <div className="explore-results-heading" aria-live="polite">
          <div>
            <span className="explore-results-kicker">Descubre oportunidades</span>
            <h2 className="explore-results-title">
              {category || (nearby ? "Intercambios cerca de ti" : "Todas las categorías")}
            </h2>
          </div>
          <span className="explore-results-count">
            {items.length} {items.length === 1 ? "publicación" : "publicaciones"}
          </span>
        </div>
      )}

      {isLoading ? (
        <div className="exchanges-grid" aria-label="Cargando publicaciones" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton-card" aria-hidden="true" />
          ))}
        </div>
      ) : !pageError && items.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><Search size={25} /></div>
          <span className="empty-state-kicker">Aún no encontramos coincidencias</span>
          <h3>{search ? `No hay resultados para “${search}”` : "No hay publicaciones por aquí todavía"}</h3>
          <p>
            {nearby
              ? "Amplía el radio de búsqueda o explora todas las publicaciones."
              : "Prueba con otra búsqueda o categoría. También puedes iniciar la comunidad con tu primera publicación."}
          </p>
          <div className="empty-state-actions">
            {(search || category || nearby) && (
              <button type="button" className="btn btn-outline" onClick={clearFilters}>
                Limpiar filtros
              </button>
            )}
            <Link to="/create-exchange" className="btn btn-primary">
              <Plus size={17} />
              Publicar un intercambio
            </Link>
          </div>
        </div>
      ) : !pageError && (
        <div className="exchanges-grid">
          {items.map((exchange) => (
            <ExchangeCard key={exchange.id} exchange={exchange} />
          ))}
        </div>
      )}
    </div>
  );
}
