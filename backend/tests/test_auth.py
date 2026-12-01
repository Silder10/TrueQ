from app.services import emails as email_service
from tests.conftest import login_user, register_user


def test_csrf_endpoint_returns_a_token(client):
    response = client.get("/api/auth/csrf")

    assert response.status_code == 200
    assert response.get_json()["csrf_token"]


def test_csrf_protects_mutating_requests_when_enabled(client, app):
    app.config["WTF_CSRF_ENABLED"] = True
    payload = {
        "username": "ana",
        "email": "ana@example.com",
        "password": "Clave1234!",
    }

    rejected = client.post("/api/auth/register", json=payload)
    assert rejected.status_code == 400

    token = client.get("/api/auth/csrf").get_json()["csrf_token"]
    accepted = client.post(
        "/api/auth/register",
        json=payload,
        headers={"X-CSRFToken": token},
    )
    assert accepted.status_code == 201


def test_register_creates_user_and_logs_in(client):
    response = register_user(client)
    assert response.status_code == 201
    assert response.get_json()["user"]["username"] == "ana"

    me = client.get("/api/auth/me")
    assert me.get_json()["user"]["email"] == "ana@example.com"


def test_register_rejects_short_password(client):
    response = client.post(
        "/api/auth/register",
        json={"username": "ana", "email": "ana@example.com", "password": "123"},
    )
    assert response.status_code == 400
    assert "password" in response.get_json()["fields"]


def test_register_rejects_duplicate_email(client):
    register_user(client)
    response = register_user(client, username="otra")
    assert response.status_code == 409


def test_login_wrong_password_returns_401(client):
    register_user(client)
    response = login_user(client, password="incorrecta")
    assert response.status_code == 401


def test_login_correct_credentials(client):
    register_user(client)
    client.post("/api/auth/logout")
    response = login_user(client)
    assert response.status_code == 200


def test_logout_requires_auth(client):
    response = client.post("/api/auth/logout")
    assert response.status_code == 401


def test_me_without_session_returns_null_user(client):
    response = client.get("/api/auth/me")
    assert response.status_code == 200
    assert response.get_json()["user"] is None


def test_register_with_city_and_interests(client):
    response = client.post(
        "/api/auth/register",
        json={
            "username": "ana",
            "email": "ana@example.com",
            "password": "Clave1234!",
            "city": "Barranquilla",
            "interests": ["Bienes", "Servicios"],
        },
    )
    assert response.status_code == 201
    body = response.get_json()["user"]
    assert body["city"] == "Barranquilla"
    assert body["interests"] == ["Bienes", "Servicios"]


def test_register_rejects_invalid_interest(client):
    response = client.post(
        "/api/auth/register",
        json={
            "username": "ana",
            "email": "ana@example.com",
            "password": "Clave1234!",
            "interests": ["NoExiste"],
        },
    )
    assert response.status_code == 400
    assert "interests" in response.get_json()["fields"]


def test_register_with_phone_only(client):
    response = client.post(
        "/api/auth/register",
        json={"username": "ana", "phone": "3001234567", "password": "Clave1234!"},
    )
    assert response.status_code == 201
    assert response.get_json()["user"]["phone"] == "3001234567"


def test_register_requires_email_or_phone(client):
    response = client.post(
        "/api/auth/register",
        json={"username": "ana", "password": "Clave1234!"},
    )
    assert response.status_code == 400
    assert "email" in response.get_json()["fields"]


def test_login_with_phone(client):
    client.post(
        "/api/auth/register",
        json={"username": "ana", "phone": "3001234567", "password": "Clave1234!"},
    )
    client.post("/api/auth/logout")

    response = client.post("/api/auth/login", json={"identifier": "3001234567", "password": "Clave1234!"})
    assert response.status_code == 200


def test_profile_password_change_uses_shared_password_policy(client):
    register_user(client)

    response = client.put(
        "/api/users/me",
        data={"new_password": "weakpassword"},
    )

    assert response.status_code == 400
    assert "mayúscula" in response.get_json()["error"]


def test_profile_password_change_sends_confirmation(client, monkeypatch):
    register_user(client)
    client.application.config["RESEND_API_KEY"] = "re_test_key"
    client.application.config["MAIL_FROM"] = "no-reply@example.com"
    sent_emails = []
    monkeypatch.setattr(email_service.resend.Emails, "send", sent_emails.append)

    response = client.put(
        "/api/users/me",
        data={"new_password": "NuevaClave123!"},
    )

    assert response.status_code == 200
    assert response.get_json()["password_confirmation_sent"] is True
    assert sent_emails[0]["to"] == ["ana@example.com"]
    assert "NuevaClave123!" not in str(sent_emails[0])


def test_profile_password_change_succeeds_if_confirmation_email_fails(client):
    register_user(client)
    client.application.config["RESEND_API_KEY"] = None

    response = client.put(
        "/api/users/me",
        data={"new_password": "NuevaClave123!"},
    )

    assert response.status_code == 200
    assert response.get_json()["password_confirmation_sent"] is False

    client.post("/api/auth/logout")
    assert login_user(client, password="NuevaClave123!").status_code == 200
