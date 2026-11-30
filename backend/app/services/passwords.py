import re


def validate_password(password):
    errors = []

    if len(password) < 8:
        errors.append("Debe tener al menos 8 caracteres.")
    if len(password) > 128:
        errors.append("No puede superar los 128 caracteres.")
    if not re.search(r"[A-Z]", password):
        errors.append("Debe incluir al menos una letra mayúscula.")
    if not re.search(r"[a-z]", password):
        errors.append("Debe incluir al menos una letra minúscula.")
    if not re.search(r"\d", password):
        errors.append("Debe incluir al menos un número.")
    if not re.search(r"[^A-Za-z0-9\s]", password):
        errors.append("Debe incluir al menos un carácter especial.")

    return errors
