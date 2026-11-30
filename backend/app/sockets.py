from flask_login import current_user
from flask_socketio import disconnect, join_room, leave_room

from app.extensions import db, socketio
from app.models import Block, User


def conversation_room(user_id_a, user_id_b):
    """Nombre de sala determinístico para una conversación entre dos usuarios,
    sin importar quién sea 'a' o 'b'."""
    low, high = sorted([int(user_id_a), int(user_id_b)])
    return f"conv:{low}:{high}"


def _is_active_user():
    if not current_user.is_authenticated:
        return False

    user_id = current_user.id
    with db.engine.connect() as connection:
        is_suspended = connection.execute(
            db.select(User.is_suspended).where(User.id == user_id)
        ).scalar_one_or_none()

    return is_suspended is False


def _can_join_conversation(other_user_id):
    if not _is_active_user():
        return False

    try:
        other_user_id = int(other_user_id)
    except (TypeError, ValueError):
        return False

    if other_user_id == current_user.id:
        return False
    if db.session.get(User, other_user_id) is None:
        return False

    return not (
        Block.query.filter_by(blocker_id=current_user.id, blocked_id=other_user_id).first()
        or Block.query.filter_by(blocker_id=other_user_id, blocked_id=current_user.id).first()
    )


@socketio.on("connect")
def handle_connect():
    if not _is_active_user():
        return False  # rechaza la conexión si no hay sesión válida
    return True


@socketio.on("join_conversation")
def handle_join(data):
    if not _can_join_conversation(data.get("other_user_id")):
        disconnect()
        return
    other_user_id = data.get("other_user_id")
    if other_user_id is None:
        return
    join_room(conversation_room(current_user.id, other_user_id))


@socketio.on("leave_conversation")
def handle_leave(data):
    if not current_user.is_authenticated:
        return
    other_user_id = data.get("other_user_id")
    if other_user_id is None:
        return
    leave_room(conversation_room(current_user.id, other_user_id))
