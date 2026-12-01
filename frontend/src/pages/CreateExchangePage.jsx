import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ImagePlus, Package, Wrench, Boxes } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, uploadUrl } from "../api/client";
import "./CreateExchangePage.css";

const CATEGORIES = [
  { value: "Materiales", icon: Boxes, desc: "Insumos, sobrantes, telas…" },
  { value: "Bienes", icon: Package, desc: "Objetos, ropa, tecnología…" },
  { value: "Servicios", icon: Wrench, desc: "Clases, reparaciones…" },
];

export function CreateExchangePage() {
  const { id } = useParams(); // presente solo en modo edición (/exchanges/:id/edit)
  const isEditMode = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState({ category: "", title: "", offers: "", seeks: "", description: "" });
  const [image, setImage] = useState(null);
  const [existingPreview, setExistingPreview] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(isEditMode);
  const previewUrlRef = useRef(null);
  const imageInputRef = useRef(null);
  const preview = imagePreview || existingPreview;

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  useEffect(() => {
    if (!isEditMode) return;
    api
      .get(`/api/exchanges/${id}`)
      .then((data) => {
        const e = data.exchange;
        setForm({
          category: e.category,
          title: e.title,
          offers: e.offers,
          seeks: e.seeks,
          description: e.description || "",
        });
        setExistingPreview(uploadUrl(e.image));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id, isEditMode]);

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }

    setImage(file || null);
    if (file) {
      previewUrlRef.current = URL.createObjectURL(file);
      setImagePreview(previewUrlRef.current);
    } else {
      setImagePreview(null);
    }
  };

  const clearImage = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setImage(null);
    setImagePreview(null);
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setSubmitting(true);

    const formData = new FormData();
    formData.append("title", form.title);
    formData.append("offers", form.offers);
    formData.append("seeks", form.seeks);
    formData.append("description", form.description);
    formData.append("category", form.category);
    if (image) formData.append("image", image);

    try {
      const data = isEditMode
        ? await api.putForm(`/api/exchanges/${id}`, formData)
        : await api.postForm("/api/exchanges", formData);
      navigate(`/exchanges/${data.exchange.id}`);
    } catch (err) {
      setError(err.message);
      setFieldErrors(err.fields || {});
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <p>Cargando…</p>;

  return (
    <div className="stack create-exchange">
      <Link to={isEditMode ? `/exchanges/${id}` : "/exchanges"} className="create-exchange-back">
        <ArrowLeft size={17} />
        Volver a explorar
      </Link>

      <div className="create-exchange-heading">
        <span className="create-exchange-eyebrow">PUBLICA EN TRUEQ</span>
        <h1>{isEditMode ? "Editar publicación" : "Publica tu intercambio"}</h1>
        <p>
          {isEditMode
            ? "Los cambios vuelven a pasar por revisión de un administrador."
            : "Cuéntale a la comunidad qué tienes y qué te gustaría recibir."}
        </p>
      </div>

      {error && <div className="banner banner-error" role="alert">{error}</div>}

      <form onSubmit={handleSubmit} className="stack">
        <section className="form-section">
          <h2 className="form-section-title"><span className="form-step">01</span> Tipo de intercambio</h2>
          <p className="form-section-hint">Elige la categoría que mejor describe lo que ofreces.</p>
          <div className="type-grid">
            {CATEGORIES.map(({ value, icon: Icon, desc }) => (
              <button
                type="button"
                key={value}
                className={`type-card ${form.category === value ? "type-card-active" : ""}`}
                onClick={() => setForm((f) => ({ ...f, category: value }))}
                aria-pressed={form.category === value}
              >
                <Icon size={22} />
                <strong>{value}</strong>
                <span>{desc}</span>
              </button>
            ))}
          </div>
          {fieldErrors.category && <div className="field-error" role="alert">{fieldErrors.category}</div>}
        </section>

        <section className="form-section">
          <h2 className="form-section-title"><span className="form-step">02</span> Detalles del intercambio</h2>
          <p className="form-section-hint">Una descripción clara ayuda a encontrar la mejor coincidencia.</p>
          <div className="field">
            <label htmlFor="title">Título</label>
            <input id="title" value={form.title} onChange={update("title")} required maxLength={120} />
            {fieldErrors.title && <div className="field-error">{fieldErrors.title}</div>}
          </div>
          <div className="field">
            <label htmlFor="offers">¿Qué ofreces?</label>
            <input id="offers" value={form.offers} onChange={update("offers")} placeholder="Ej. Bicicleta rodado 26" />
            {fieldErrors.offers && <div className="field-error">{fieldErrors.offers}</div>}
          </div>
          <div className="field">
            <label htmlFor="seeks">¿Qué buscas a cambio?</label>
            <input id="seeks" value={form.seeks} onChange={update("seeks")} placeholder="Ej. Herramientas o algo de jardín" />
            {fieldErrors.seeks && <div className="field-error">{fieldErrors.seeks}</div>}
          </div>
          <div className="field">
            <label htmlFor="description">Descripción (opcional)</label>
            <textarea
              id="description"
              rows={4}
              value={form.description}
              onChange={update("description")}
              placeholder="Estado del objeto, disponibilidad, detalles extra…"
            />
          </div>
        </section>

        <section className="form-section">
          <h2 className="form-section-title"><span className="form-step">03</span> Imagen</h2>
          <p className="form-section-hint">Una foto ayuda a que otras personas conozcan mejor tu publicación.</p>
          <label className="image-drop">
            <input
              ref={imageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleImageChange}
              className="image-file-input"
            />
            {preview ? (
              <>
                <img src={preview} alt="Vista previa de la publicación" className="image-drop-preview" />
                <span>{image ? "Imagen seleccionada · haz clic para cambiarla" : "Haz clic para cambiar la imagen"}</span>
              </>
            ) : (
              <>
                <ImagePlus size={28} />
                <strong>Agregar una imagen</strong>
                <span>PNG, JPG, WEBP o GIF</span>
              </>
            )}
          </label>
          {image && (
            <button type="button" className="image-clear-button" onClick={clearImage}>
              Quitar imagen seleccionada
            </button>
          )}
        </section>

        <button type="submit" className="btn btn-primary btn-full create-exchange-submit" disabled={submitting}>
          {submitting ? <span className="spinner" /> : isEditMode ? "Guardar cambios" : "Publicar intercambio"}
        </button>
      </form>
    </div>
  );
}
