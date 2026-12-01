from app.models import User
from tests.conftest import login_user, register_user


def test_private_profile_hides_contact_details_from_other_users(client, db):
    register_user(client, username="private-user", email="private@example.com")
    private_user = db.session.get(User, client.get("/api/auth/me").get_json()["user"]["id"])
    private_user.is_private = True
    db.session.commit()
    private_user_id = private_user.id
    client.post("/api/auth/logout")

    register_user(client, username="visitor", email="visitor@example.com")
    response = client.get(f"/api/users/{private_user_id}")
    profile = response.get_json()["user"]

    assert response.status_code == 200
    assert profile["is_private"] is True
    assert "email" not in profile
    assert "phone" not in profile

    client.post("/api/auth/logout")
    login_user(client, email="private@example.com")
    own_profile = client.get(f"/api/users/{private_user_id}").get_json()["user"]
    assert own_profile["email"] == "private@example.com"


def test_blocked_users_endpoint_lists_only_the_current_users_blocks(client):
    register_user(client, username="blocker", email="blocker@example.com")
    client.post("/api/auth/logout")

    register_user(client, username="blocked", email="blocked@example.com")
    blocked_id = client.get("/api/auth/me").get_json()["user"]["id"]
    client.post("/api/auth/logout")
    login_user(client, email="blocker@example.com")

    response = client.post(f"/api/users/{blocked_id}/block")
    assert response.status_code == 201

    blocked_users = client.get("/api/users/blocked")
    assert [user["id"] for user in blocked_users.get_json()["items"]] == [blocked_id]


def test_favorites_endpoint_lists_the_current_users_favorites(client):
    register_user(client)
    created = client.post(
        "/api/exchanges",
        data={
            "title": "Libro",
            "offers": "Libro de cocina",
            "seeks": "Otro libro",
            "category": "Bienes",
        },
    )
    exchange_id = created.get_json()["exchange"]["id"]

    assert client.post(f"/api/favorites/{exchange_id}").get_json()["favorited"] is True
    favorites = client.get("/api/favorites")
    items = favorites.get_json()["items"]

    assert favorites.status_code == 200
    assert len(items) == 1
    assert items[0]["exchange"]["id"] == exchange_id
