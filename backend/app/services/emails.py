import html

import resend
from flask import current_app


def send_password_change_confirmation(user):
    if not user.email:
        current_app.logger.warning(
            "No se envió confirmación de cambio de contraseña: la cuenta no tiene correo."
        )
        return False

    api_key = current_app.config.get("RESEND_API_KEY")
    sender = current_app.config.get("MAIL_FROM")
    if not api_key or not sender:
        current_app.logger.error(
            "No se envió confirmación de cambio de contraseña: falta configurar Resend."
        )
        return False

    recovery_url = f"{current_app.config['FRONTEND_URL'].rstrip('/')}/forgot-password"
    username = html.escape(user.username or "")

    try:
        resend.api_key = api_key
        resend.Emails.send(
            {
                "from": sender,
                "to": [user.email],
                "subject": "Se cambió la contraseña de tu cuenta TrueQ",
                "html": f"""
                    <div style="font-family:Arial,sans-serif;color:#202938;line-height:1.6">
                        <h1 style="color:#253b80">Cambio de contraseña</h1>
                        <p>Hola {username},</p>
                        <p>La contraseña de tu cuenta de TrueQ se cambió correctamente.</p>
                        <p>Si no realizaste este cambio, inicia la recuperación de tu cuenta
                        inmediatamente desde <a href="{recovery_url}">este enlace</a>.</p>
                    </div>
                """,
                "text": (
                    "La contraseña de tu cuenta de TrueQ se cambió correctamente.\n\n"
                    "Si no realizaste este cambio, inicia la recuperación de tu cuenta "
                    f"desde aquí: {recovery_url}"
                ),
            }
        )
    except Exception:
        current_app.logger.exception(
            "No se pudo enviar el correo de confirmación de cambio de contraseña."
        )
        return False

    return True
