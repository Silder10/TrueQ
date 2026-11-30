from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from app.extensions import db
from app.models import ExchangeCategory, User
from app.services.emails import send_password_change_confirmation
from app.services.geolocation import valid_coordinates
from app.services.passwords import validate_password
from app.services.uploads import InvalidImageError, save_image

users_bp = Blueprint("users", __name__, url_prefix="/api/users")


@users_bp.get("/<int:user_id>")
@login_required
def get_profile(user_id):
    user = db.get_or_404(User, user_id)

    if user.is_private and user.id != current_user.id:
        return jsonify(user=user.to_dict()), 200  # Perfil visible sin datos sensibles.

    return jsonify(user=user.to_dict(include_email=(user.id == current_user.id)))


@users_bp.put("/me")
@login_required
def update_settings():
    username = request.form.get("username")
    email = request.form.get("email")
    bio = request.form.get("bio")
    city = request.form.get("city")
    latitude = request.form.get("latitude")
    longitude = request.form.get("longitude")
    new_password = request.form.get("new_password")
    is_private = request.form.get("is_private")
    interests_raw = request.form.get("interests")  # CSV: "Materiales,Bienes"
    password_changed = False

    if username:
        existing = User.query.filter(
            User.username == username,
            User.id != current_user.id,
        ).first()

        if existing:
            return jsonify(error="Ese nombre de usuario ya está en uso."), 409

        current_user.username = username

    if email:
        existing = User.query.filter(
            User.email == email,
            User.id != current_user.id,
        ).first()

        if existing:
            return jsonify(error="Ese correo ya está en uso."), 409

        current_user.email = email

    if bio is not None:
        current_user.bio = bio

    if city is not None:
        current_user.city = city.strip() or None

    if latitude is not None and longitude is not None:
        if latitude == "" and longitude == "":
            current_user.latitude = None
            current_user.longitude = None

        elif not valid_coordinates(latitude, longitude):
            return jsonify(error="Coordenadas inválidas."), 400

        else:
            current_user.latitude = float(latitude)
            current_user.longitude = float(longitude)

    if interests_raw is not None:
        interests = [
            interest.strip()
            for interest in interests_raw.split(",")
            if interest.strip()
        ]

        valid_categories = {category.value for category in ExchangeCategory}

        if any(interest not in valid_categories for interest in interests):
            return jsonify(error="Selección de intereses inválida."), 400

        current_user.interests = interests

    if is_private is not None:
        current_user.is_private = is_private == "true"

    avatar = request.files.get("avatar")

    if avatar and avatar.filename != "":
        try:
            current_user.avatar = save_image(
                avatar,
                old_filename=current_user.avatar,
            )
        except InvalidImageError as exc:
            return jsonify(error=str(exc)), 400

    if new_password:
        password_errors = validate_password(new_password)
        if password_errors:
            return jsonify(
                error=" ".join(password_errors)
            ), 400

        current_user.set_password(new_password)
        password_changed = True

    db.session.commit()

    password_confirmation_sent = (
        send_password_change_confirmation(current_user)
        if password_changed
        else None
    )

    return jsonify(
        user=current_user.to_dict(include_email=True),
        password_confirmation_sent=password_confirmation_sent,
    )