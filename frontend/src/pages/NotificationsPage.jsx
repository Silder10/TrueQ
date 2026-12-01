import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell, Check, CheckCheck, Clock3, Inbox, RefreshCw, X,
} from "lucide-react";
import { api } from "../api/client";
import "./NotificationsPage.css";

const REFRESH_INTERVAL = 5000;

const STATUS_CLASS = {
  Pendiente: "activity-status-pending",
  Aceptada: "activity-status-accepted",
  Rechazada: "activity-status-rejected",
};

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Fecha no disponible";
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function notifyCountChanged() {
  window.dispatchEvent(new Event("trueq:notifications-updated"));
}

export function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notificationError, setNotificationError] = useState(null);
  const [requestError, setRequestError] = useState(null);
  const [busyRequestId, setBusyRequestId] = useState(null);
  const [busyNotificationId, setBusyNotificationId] = useState(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const inFlightRef = useRef(false);

  const refresh = useCallback(async () => {
    if (document.visibilityState === "hidden" || inFlightRef.current) return;
    inFlightRef.current = true;
    setRefreshing(true);

    const [notificationResult, requestResult] = await Promise.allSettled([
      api.get("/api/notifications"),
      api.get("/api/exchanges/requests"),
    ]);

    if (notificationResult.status === "fulfilled") {
      setNotifications(notificationResult.value.items);
      setNotificationError(null);
    } else {
      setNotificationError(notificationResult.reason.message);
    }

    if (requestResult.status === "fulfilled") {
      setRequests(requestResult.value.items);
      setRequestError(null);
    } else {
      setRequestError(requestResult.reason.message);
    }

    if (notificationResult.status === "fulfilled") setLastUpdated(new Date());
    setLoading(false);
    setRefreshing(false);
    inFlightRef.current = false;
  }, []);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") refresh();
    };

    const initialRefresh = window.setTimeout(refresh, 0);
    const interval = window.setInterval(refresh, REFRESH_INTERVAL);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearTimeout(initialRefresh);
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [refresh]);

  const resolveRequest = async (requestId, action) => {
    setBusyRequestId(requestId);
    setRequestError(null);
    try {
      const data = await api.post(`/api/exchanges/requests/${requestId}/${action}`);
      setRequests((current) => current.map((request) =>
        request.id === requestId ? data.request : request
      ));
      notifyCountChanged();
      await refresh();
    } catch (error) {
      setRequestError(error.message);
    } finally {
      setBusyRequestId(null);
    }
  };

  const markRead = async (notificationId) => {
    setBusyNotificationId(notificationId);
    setNotificationError(null);
    try {
      const data = await api.post(`/api/notifications/${notificationId}/read`);
      setNotifications((current) => current.map((notification) =>
        notification.id === notificationId ? data.notification : notification
      ));
      notifyCountChanged();
    } catch (error) {
      setNotificationError(error.message);
    } finally {
      setBusyNotificationId(null);
    }
  };

  const markAllRead = async () => {
    setMarkingAllRead(true);
    setNotificationError(null);
    try {
      await api.post("/api/notifications/read-all");
      setNotifications((current) => current.map((notification) => ({
        ...notification,
        is_read: true,
      })));
      notifyCountChanged();
    } catch (error) {
      setNotificationError(error.message);
    } finally {
      setMarkingAllRead(false);
    }
  };

  const pendingCount = requests.filter((request) => request.status === "Pendiente").length;
  const unreadCount = notifications.filter((notification) => !notification.is_read).length;
  const orderedRequests = [...requests].sort((a, b) =>
    Number(b.status === "Pendiente") - Number(a.status === "Pendiente")
  );

  return (
    <div className="notifications-page">
      <header className="activity-header">
        <div>
          <span className="activity-eyebrow">TU ESPACIO EN TRUEQ</span>
          <h1>Actividad</h1>
          <p>Revisa las novedades y gestiona las solicitudes de tus intercambios.</p>
        </div>
        <div className="activity-header-actions">
          <span className="activity-refresh-status">
            <span className="activity-live-dot" />
            {refreshing ? "Actualizando…" : "Se actualiza cada 5 s"}
          </span>
          <button
            type="button"
            className="btn btn-outline activity-refresh-button"
            onClick={refresh}
            disabled={refreshing}
          >
            <RefreshCw size={16} className={refreshing ? "activity-spinning" : ""} />
            Actualizar
          </button>
        </div>
      </header>

      <section className="activity-section" aria-labelledby="requests-heading">
        <div className="activity-section-header">
          <div className="activity-section-title">
            <span className="activity-section-icon"><Inbox size={19} /></span>
            <div>
              <h2 id="requests-heading">Solicitudes recibidas</h2>
              <p>Responde a las personas interesadas en tus publicaciones.</p>
            </div>
          </div>
          {pendingCount > 0 && (
            <span className="activity-count">{pendingCount} pendiente{pendingCount === 1 ? "" : "s"}</span>
          )}
        </div>

        {requestError && <div className="banner banner-error" role="alert">{requestError}</div>}
        {loading ? (
          <div className="activity-loading"><span className="spinner" /> Cargando solicitudes…</div>
        ) : requests.length === 0 && !requestError ? (
          <div className="activity-empty">
            <Inbox size={25} />
            <strong>Aún no tienes solicitudes</strong>
            <span>Cuando alguien se interese por un intercambio, aparecerá aquí.</span>
          </div>
        ) : requests.length > 0 ? (
          <div className="activity-list">
            {orderedRequests.map((request) => (
              <article className="activity-card request-card" key={request.id}>
                <div className="activity-card-icon request-card-icon"><Inbox size={18} /></div>
                <div className="activity-card-content">
                  <p>
                    <strong>{request.requester?.username || "Una persona"}</strong>
                    {" solicitó "}
                    <strong>{request.exchange?.title || "un intercambio"}</strong>
                  </p>
                  <span className="activity-card-date">{formatDate(request.created_at)}</span>
                </div>
                <div className="request-card-actions">
                  {request.status === "Pendiente" ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary request-action-button"
                        onClick={() => resolveRequest(request.id, "accept")}
                        disabled={busyRequestId !== null}
                      >
                        {busyRequestId === request.id ? <span className="spinner" /> : <Check size={16} />}
                        Aceptar
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger request-action-button"
                        onClick={() => resolveRequest(request.id, "reject")}
                        disabled={busyRequestId !== null}
                        aria-label={`Rechazar solicitud de ${request.requester?.username || "esta persona"}`}
                      >
                        {busyRequestId === request.id ? <span className="spinner" /> : <X size={16} />}
                        Rechazar
                      </button>
                    </>
                  ) : (
                    <span className={`activity-status ${STATUS_CLASS[request.status] || ""}`}>
                      {request.status}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </section>

      <section className="activity-section" aria-labelledby="notifications-heading">
        <div className="activity-section-header">
          <div className="activity-section-title">
            <span className="activity-section-icon"><Bell size={19} /></span>
            <div>
              <h2 id="notifications-heading">Notificaciones</h2>
              <p>
                {lastUpdated
                  ? `Actualizado a las ${new Intl.DateTimeFormat("es-CO", { timeStyle: "short" }).format(lastUpdated)}`
                  : "Novedades de tus intercambios y conversaciones."}
              </p>
            </div>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              className="btn btn-outline mark-all-read"
              onClick={markAllRead}
              disabled={markingAllRead}
            >
              {markingAllRead ? <span className="spinner" /> : <CheckCheck size={16} />}
              Marcar todas como leídas
            </button>
          )}
        </div>

        {notificationError && <div className="banner banner-error" role="alert">{notificationError}</div>}
        {loading ? (
          <div className="activity-loading"><span className="spinner" /> Cargando notificaciones…</div>
        ) : notifications.length === 0 && !notificationError ? (
          <div className="activity-empty">
            <Bell size={25} />
            <strong>Todo está al día</strong>
            <span>Cuando haya novedades, las verás aquí.</span>
          </div>
        ) : notifications.length > 0 ? (
          <div className="activity-list">
            {notifications.map((notification) => (
              <article
                className={`activity-card notification-card ${notification.is_read ? "" : "notification-card-unread"}`}
                key={notification.id}
              >
                <div className="activity-card-icon"><Bell size={18} /></div>
                <div className="activity-card-content">
                  <p>{notification.message}</p>
                  <span className="activity-card-date">
                    <Clock3 size={13} />
                    {formatDate(notification.created_at)}
                  </span>
                </div>
                {!notification.is_read && (
                  <button
                    type="button"
                    className="btn btn-outline notification-read-button"
                    onClick={() => markRead(notification.id)}
                    disabled={busyNotificationId === notification.id}
                    aria-label={`Marcar como leída: ${notification.message}`}
                  >
                    {busyNotificationId === notification.id ? <span className="spinner" /> : <Check size={16} />}
                    <span>Marcar leída</span>
                  </button>
                )}
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
