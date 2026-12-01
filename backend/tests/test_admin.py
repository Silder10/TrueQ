from flask import g

from app.models import Exchange, ModerationStatus, User
from tests.conftest import register_user


def _make_admin(db, email):
    user = User.query.filter_by(email=email).first()
    user.role = "admin"
    db.session.commit()


def test_delete_user_with_related_data_does_not_raise(client, db):
    """
    En el proyecto original, borrar un usuario con mensajes, solicitudes,
    favoritos o notificaciones asociadas lanzaba IntegrityError porque
    ninguna FK tenía ondelete='CASCADE'. Este test reproduce ese escenario
    exacto: un usuario con actividad real, y verifica que el borrado
    funciona limpio.
    """
    register_user(client, username="owner", email="owner@example.com")
    create = client.post(
        "/api/exchanges",
        data={"title": "Sofá", "offers": "Sofá 3 cuerpos", "seeks": "Comedor", "category": "Bienes"},
    )
    exchange_id = create.get_json()["exchange"]["id"]
    exchange = db.session.get(Exchange, exchange_id)
    exchange.moderation_status = ModerationStatus.APROBADO
    db.session.commit()
    client.post("/api/auth/logout")

    register_user(client, username="buyer", email="buyer@example.com")
    client.post(f"/api/exchanges/{exchange_id}/request")  # crea ExchangeRequest + Notification
    client.post(f"/api/favorites/{exchange_id}")  # crea Favorite
    client.post(f"/api/chat/{1}", json={"content": "Hola, me interesa"})  # crea Message
    client.post("/api/auth/logout")

    register_user(client, username="root", email="root@example.com")
    _make_admin(db, "root@example.com")

    owner = User.query.filter_by(email="owner@example.com").first()
    response = client.delete(f"/api/admin/users/{owner.id}")

    assert response.status_code == 200
    assert User.query.filter_by(email="owner@example.com").first() is None


def test_non_admin_cannot_access_admin_routes(client):
    register_user(client)
    response = client.get("/api/admin/users")
    assert response.status_code == 403


def test_admin_can_promote_user(client, db):
    register_user(client, username="root", email="root@example.com")
    _make_admin(db, "root@example.com")

    register_user(client, username="other", email="other@example.com")
    other = User.query.filter_by(email="other@example.com").first()

    client.post("/api/auth/logout")
    client.post("/api/auth/login", json={"email": "root@example.com", "password": "Clave1234!"})

    response = client.post(f"/api/admin/users/{other.id}/make-admin")
    assert response.status_code == 200
    assert response.get_json()["user"]["role"] == "admin"


def test_admin_can_approve_pending_exchange(client, db):
    register_user(client, username="owner", email="owner@example.com")
    create = client.post(
        "/api/exchanges",
        data={"title": "Pendiente", "offers": "x", "seeks": "y", "category": "Bienes"},
    )
    exchange_id = create.get_json()["exchange"]["id"]
    client.post("/api/auth/logout")

    register_user(client, username="root", email="root@example.com")
    _make_admin(db, "root@example.com")
    client.post("/api/auth/logout")
    client.post("/api/auth/login", json={"email": "root@example.com", "password": "Clave1234!"})

    response = client.post(f"/api/admin/exchanges/{exchange_id}/approve")
    assert response.status_code == 200
    assert response.get_json()["exchange"]["moderation_status"] == "Aprobado"


def test_admin_can_reject_pending_exchange_with_note(client, db):
    register_user(client, username="owner", email="owner@example.com")
    create = client.post(
        "/api/exchanges",
        data={"title": "Sospechosa", "offers": "x", "seeks": "y", "category": "Bienes"},
    )
    exchange_id = create.get_json()["exchange"]["id"]
    client.post("/api/auth/logout")

    register_user(client, username="root", email="root@example.com")
    _make_admin(db, "root@example.com")
    client.post("/api/auth/logout")
    client.post("/api/auth/login", json={"email": "root@example.com", "password": "Clave1234!"})

    response = client.post(f"/api/admin/exchanges/{exchange_id}/reject", json={"note": "Contenido duplicado"})
    assert response.status_code == 200
    body = response.get_json()["exchange"]
    assert body["moderation_status"] == "Rechazado"
    assert body["moderation_note"] == "Contenido duplicado"


def test_suspended_user_cannot_login(client, db):
    register_user(client, username="bad", email="bad@example.com")
    user = User.query.filter_by(email="bad@example.com").first()
    user.is_suspended = True
    db.session.commit()
    client.post("/api/auth/logout")

    response = client.post("/api/auth/login", json={"email": "bad@example.com", "password": "Clave1234!"})
    assert response.status_code == 403


def test_suspension_revokes_existing_session(client, db):
    register_user(client, username="active", email="active@example.com")
    user = User.query.filter_by(email="active@example.com").first()
    user.is_suspended = True
    db.session.commit()
    g.pop("_login_user", None)

    response = client.get("/api/notifications")

    assert response.status_code == 401


def test_admin_lists_and_deletes_exchange(client, db):
    register_user(client, username="owner", email="owner@example.com")
    exchange = client.post(
        "/api/exchanges",
        data={"title": "Banco", "offers": "Banco", "seeks": "Planta", "category": "Bienes"},
    ).get_json()["exchange"]
    client.post("/api/auth/logout")

    register_user(client, username="root", email="root@example.com")
    _make_admin(db, "root@example.com")

    dashboard = client.get("/api/admin/dashboard")
    assert dashboard.status_code == 200
    assert dashboard.get_json()["users_count"] == 2
    assert dashboard.get_json()["exchanges_count"] == 1

    users = client.get("/api/admin/users")
    assert {user["username"] for user in users.get_json()["items"]} == {"owner", "root"}

    exchanges = client.get("/api/admin/exchanges?moderation_status=Pendiente")
    assert [item["id"] for item in exchanges.get_json()["items"]] == [exchange["id"]]
    invalid_filter = client.get("/api/admin/exchanges?moderation_status=desconocido")
    assert invalid_filter.status_code == 400

    self_delete = client.delete(f"/api/admin/users/{client.get('/api/auth/me').get_json()['user']['id']}")
    assert self_delete.status_code == 400

    deleted = client.delete(f"/api/admin/exchanges/{exchange['id']}")
    assert deleted.status_code == 200
    assert client.get("/api/admin/exchanges").get_json()["total"] == 0
