from tests.conftest import login_user, register_user


def _create_pair(client):
    register_user(client, username="ana", email="ana@example.com")
    first_id = client.get("/api/auth/me").get_json()["user"]["id"]
    client.post("/api/auth/logout")

    register_user(client, username="bea", email="bea@example.com")
    second_id = client.get("/api/auth/me").get_json()["user"]["id"]
    client.post("/api/auth/logout")
    login_user(client, email="ana@example.com")
    return first_id, second_id


def test_conversations_and_chat_endpoints_return_messages(client):
    first_id, _second_id = _create_pair(client)
    client.post("/api/auth/logout")
    login_user(client, email="bea@example.com")
    sent = client.post(
        f"/api/chat/{first_id}",
        json={"content": "Hola, ¿sigue disponible?"},
    )
    assert sent.status_code == 201

    conversations = client.get("/api/conversations")
    assert [user["id"] for user in conversations.get_json()["items"]] == [first_id]

    thread = client.get(f"/api/chat/{first_id}")
    body = thread.get_json()
    assert thread.status_code == 200
    assert body["messages"][0]["content"] == "Hola, ¿sigue disponible?"
    assert body["is_blocked"] is False
    assert body["is_muted"] is False


def test_chat_rejects_self_and_empty_messages(client):
    first_id, second_id = _create_pair(client)

    self_message = client.post(f"/api/chat/{first_id}", json={"content": "Hola"})
    empty_message = client.post(f"/api/chat/{second_id}", json={"content": "   "})

    assert self_message.status_code == 400
    assert empty_message.status_code == 400


def test_mute_and_unmute_are_idempotent_and_reflected_in_chat(client):
    _first_id, second_id = _create_pair(client)

    assert client.post(f"/api/chat/{second_id}/mute").status_code == 200
    assert client.post(f"/api/chat/{second_id}/mute").status_code == 200
    assert client.get(f"/api/chat/{second_id}").get_json()["is_muted"] is True

    assert client.delete(f"/api/chat/{second_id}/mute").status_code == 200
    assert client.delete(f"/api/chat/{second_id}/mute").status_code == 200
    assert client.get(f"/api/chat/{second_id}").get_json()["is_muted"] is False


def test_muted_recipient_does_not_receive_message_notification(client):
    first_id, second_id = _create_pair(client)
    client.post(f"/api/chat/{second_id}/mute")

    client.post("/api/auth/logout")
    login_user(client, email="bea@example.com")
    response = client.post(
        f"/api/chat/{first_id}",
        json={"content": "Mensaje a una conversación silenciada"},
    )

    assert response.status_code == 201
    client.post("/api/auth/logout")
    login_user(client, email="ana@example.com")
    assert client.get("/api/notifications").get_json()["items"] == []
