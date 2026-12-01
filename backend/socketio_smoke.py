from flask import g

from app import create_app
from app.extensions import db, socketio
from tests.conftest import login_user, register_user


def test_socket_chat_requires_auth_and_conversation_membership():
    app = create_app("testing")

    with app.app_context():
        db.create_all()
        client = app.test_client()
        socket_client = None

        try:
            register_user(client, username="ana", email="ana@example.com")
            first_id = client.get("/api/auth/me").get_json()["user"]["id"]
            client.post("/api/auth/logout")

            register_user(client, username="bea", email="bea@example.com")
            second_id = client.get("/api/auth/me").get_json()["user"]["id"]
            client.post("/api/auth/logout")
            login_user(client, email="ana@example.com")

            g.pop("_login_user", None)
            assert client.get("/api/auth/me").get_json()["user"]["id"] == first_id
            g.pop("_login_user", None)
            socket_client = socketio.test_client(app, flask_test_client=client)
            assert socket_client.is_connected()
            socket_client.emit("join_conversation", {"other_user_id": second_id})

            client.post("/api/auth/logout")
            login_user(client, email="bea@example.com")
            sent = client.post(
                f"/api/chat/{first_id}",
                json={"content": "Mensaje en tiempo real"},
            )
            assert sent.status_code == 201
            assert any(
                event["name"] == "new_message"
                for event in socket_client.get_received()
            )

            client.post("/api/auth/logout")
            login_user(client, email="ana@example.com")
            g.pop("_login_user", None)
            socket_client.emit("leave_conversation", {"other_user_id": second_id})

            client.post("/api/auth/logout")
            login_user(client, email="bea@example.com")
            client.post(
                f"/api/chat/{first_id}",
                json={"content": "Mensaje después de salir"},
            )
            assert socket_client.get_received() == []
            socket_client.disconnect()
            socket_client = None

            client.post("/api/auth/logout")
            login_user(client, email="ana@example.com")
            client.post(f"/api/users/{second_id}/block")
            g.pop("_login_user", None)
            socket_client = socketio.test_client(app, flask_test_client=client)
            socket_client.emit("join_conversation", {"other_user_id": second_id})
            assert not socket_client.is_connected()
        finally:
            if socket_client is not None and socket_client.is_connected():
                socket_client.disconnect()
            db.session.remove()
            db.drop_all()
