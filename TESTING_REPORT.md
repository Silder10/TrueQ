# Informe de pruebas de TrueQ

## Alcance y entorno

- Fecha de ejecución: 2026-12-01.
- Base de código: `944250c` (`feat: mejorar experiencia e interacciones del frontend`), más las pruebas ampliadas documentadas aquí.
- Sistema operativo: Windows.
- Python: 3.10.6.
- Node.js: 24.19.0.
- npm: 12.2.3.
- Backend: configuración de pruebas con SQLite en memoria.
- Frontend: Vite 8.3.8 durante la compilación.

Las pruebas backend usan el cliente de pruebas de Flask y una base SQLite temporal creada y eliminada por los fixtures. No se conectan a la base MySQL local o de producción.

## Resultado resumido

| Comprobación | Comando | Resultado |
|---|---|---|
| Pruebas backend | `python -m pytest -q` desde `backend/` | **95 pasaron**, 0 fallaron; 22.21 s |
| Humo de Socket.IO | `python -m pytest -q socketio_smoke.py` desde `backend/`, en proceso separado | **1 pasó**, 0 fallaron; 1.88 s |
| Pruebas frontend | `node --test` desde `frontend/` | **3 pasaron**, 0 fallaron |
| Lint frontend | `npm run lint` desde `frontend/` | Código de salida 0; queda 1 advertencia preexistente |
| Compilación frontend | `npm run build` desde `frontend/` | **Correcta**; Vite transformó 1,898 módulos |
| Dependencias Python | `python -m pip check` desde `backend/` | Sin dependencias rotas |
| Sintaxis Python | `python -m compileall -q app tests migrations socketio_smoke.py` desde `backend/` | **Correcta** |
| Cabezas de migración | `python -m flask --app run.py db heads` desde `backend/`, con `FLASK_ENV=testing` | Una cabeza: `f3c7d91a2e60` |

### Advertencia de lint

Oxlint reporta `eslint(no-unused-vars)` en `frontend/src/pages/LoginPage.jsx:5`: `AuthVisual` está importado pero no se usa. No impidió lint ni compilación y no se modificó porque es ajeno al alcance de estas pruebas.

## Inventario de pruebas backend

La suite principal contiene 95 pruebas distribuidas en nueve módulos. Los identificadores siguientes corresponden a los nombres exactos de las funciones de prueba.

### `backend/tests/test_auth.py` — 17 pruebas

Registro, autenticación, validación de contraseña, perfil, correo de confirmación y sesión:

- `test_register_creates_user_and_logs_in`
- `test_register_rejects_short_password`
- `test_register_rejects_duplicate_email`
- `test_login_wrong_password_returns_401`
- `test_login_correct_credentials`
- `test_logout_requires_auth`
- `test_me_without_session_returns_null_user`
- `test_register_with_city_and_interests`
- `test_register_rejects_invalid_interest`
- `test_register_with_phone_only`
- `test_register_requires_email_or_phone`
- `test_login_with_phone`
- `test_profile_password_change_uses_shared_password_policy`
- `test_profile_password_change_sends_confirmation`
- `test_profile_password_change_succeeds_if_confirmation_email_fails`
- `test_csrf_endpoint_returns_a_token`
- `test_csrf_protects_mutating_requests_when_enabled`

### `backend/tests/test_exchanges.py` — 39 pruebas

Publicaciones, solicitudes, favoritos, búsqueda, filtros, ubicación, distancias, ciclo de intercambio, historial e imágenes:

- `test_create_exchange_persists_form_data`
- `test_create_exchange_without_image_does_not_crash`
- `test_create_exchange_invalid_category_returns_400`
- `test_create_exchange_missing_fields_returns_400`
- `test_full_request_accept_flow`
- `test_cannot_request_own_exchange`
- `test_cannot_request_exchange_pending_moderation`
- `test_toggle_favorite`
- `test_filter_by_category`
- `test_search_matches_title_and_description`
- `test_filter_by_owner_id_only_shows_approved_to_others`
- `test_distance_km_appears_when_both_have_coordinates`
- `test_distance_km_is_null_without_coordinates`
- `test_nearby_filters_out_exchanges_beyond_radius`
- `test_nearby_includes_exchanges_within_radius`
- `test_nearby_requires_own_location`
- `test_nearby_rejects_radius_out_of_range`
- `test_register_rejects_invalid_coordinates`
- `test_update_profile_rejects_invalid_coordinates`
- `test_owner_can_complete_exchange`
- `test_cannot_complete_exchange_still_available`
- `test_accepting_a_request_closes_other_pending_requests`
- `test_cannot_request_exchange_already_in_process`
- `test_accepted_requester_can_cancel_in_process_exchange`
- `test_cannot_cancel_exchange_still_available`
- `test_stranger_cannot_cancel_exchange`
- `test_non_owner_cannot_complete_exchange`
- `test_owner_can_edit_own_exchange`
- `test_editing_sends_back_to_pending_moderation`
- `test_non_owner_cannot_edit_exchange`
- `test_owner_can_delete_own_exchange`
- `test_non_owner_cannot_delete_exchange`
- `test_history_shows_only_completed_exchanges`
- `test_history_includes_other_participant`
- `test_owner_can_add_exchange_images`
- `test_non_owner_cannot_add_exchange_images`
- `test_exchange_images_have_a_max_limit`
- `test_owner_can_delete_exchange_image`
- `test_exchange_detail_and_received_request_rejection`

### `backend/tests/test_notifications.py` — 4 pruebas

- `test_unread_count_increases_on_notification`
- `test_listing_notifications_does_not_mark_as_read`
- `test_mark_all_read_clears_count`
- `test_mark_single_notification_read`

### `backend/tests/test_password_reset.py` — 6 pruebas

- `test_forgot_password_sends_reset_email`
- `test_forgot_password_always_returns_200`
- `test_forgot_password_sets_reset_token`
- `test_reset_password_with_invalid_token_fails`
- `test_reset_password_with_expired_token_fails`
- `test_reset_password_full_flow`

### `backend/tests/test_admin.py` — 8 pruebas

- `test_delete_user_with_related_data_does_not_raise`
- `test_non_admin_cannot_access_admin_routes`
- `test_admin_can_promote_user`
- `test_admin_can_approve_pending_exchange`
- `test_admin_can_reject_pending_exchange_with_note`
- `test_suspended_user_cannot_login`
- `test_suspension_revokes_existing_session`
- `test_admin_lists_and_deletes_exchange`

### `backend/tests/test_reports.py` — 8 pruebas

- `test_report_user`
- `test_cannot_report_self`
- `test_report_reason_otro_requires_description`
- `test_admin_can_resolve_report_and_suspend_user`
- `test_admin_suspending_reported_publication_actually_unpublishes_it`
- `test_block_prevents_chat_message`
- `test_unblock_allows_chat_again`
- `test_admin_can_list_reports_and_unsuspend_user`

### `backend/tests/test_reviews.py` — 6 pruebas

- `test_reviewer_must_have_participated`
- `test_create_review_after_accepted_request`
- `test_rating_out_of_range_rejected`
- `test_boolean_rating_is_rejected`
- `test_cannot_review_same_exchange_twice`
- `test_user_average_rating_reflects_reviews`

### `backend/tests/test_chat.py` — 4 pruebas

- `test_conversations_and_chat_endpoints_return_messages`
- `test_chat_rejects_self_and_empty_messages`
- `test_mute_and_unmute_are_idempotent_and_reflected_in_chat`
- `test_muted_recipient_does_not_receive_message_notification`

### `backend/tests/test_users_favorites.py` — 3 pruebas

- `test_private_profile_hides_contact_details_from_other_users`
- `test_blocked_users_endpoint_lists_only_the_current_users_blocks`
- `test_favorites_endpoint_lists_the_current_users_favorites`

### `backend/socketio_smoke.py` — 1 prueba aislada

- `test_socket_chat_requires_auth_and_conversation_membership`: comprueba conexión autenticada, unirse/salir de una sala, entrega de mensajes a miembros y rechazo de una sala bloqueada.

Esta prueba se ejecuta en un proceso pytest separado. En la suite general, el cliente de prueba Socket.IO comparte estado global de Flask y no es estable junto a los demás módulos.

## Inventario de pruebas frontend

### `frontend/src/utils/geolocation.test.js` — 3 pruebas

- `solicita ubicación precisa y acepta coordenadas aproximadas`: valida opciones de geolocalización y coordenadas aproximadas.
- `usa la localidad más cercana cuando no viene un nombre de ciudad`: valida el fallback de localidad al geocodificar.
- `rechaza coordenadas fuera del rango geográfico`: valida el rechazo de coordenadas inválidas.

## Cómo repetir las verificaciones

Desde la raíz del proyecto, en PowerShell:

```powershell
Set-Location backend
python -m pytest -q
python -m pytest -q socketio_smoke.py
python -m pip check
python -m compileall -q app tests migrations socketio_smoke.py
$env:FLASK_ENV = "testing"
python -m flask --app run.py db heads
Remove-Item Env:FLASK_ENV

Set-Location ..\frontend
node --test
npm run lint
npm run build
```

El entorno virtual debe estar activo para los comandos Python. `npm run build` genera `frontend/dist/`, que es un artefacto de compilación.

## Cobertura pendiente y límites

- No hay pruebas automatizadas de interfaz, navegador, accesibilidad ni flujos E2E; el frontend solo tiene la suite unitaria de geolocalización indicada.
- No se midió cobertura de código; `pytest-cov`/`coverage` no están instalados en el entorno.
- No se probaron migraciones contra MySQL ni operaciones sobre una base persistente.
- Los correos se verifican con funciones de envío simuladas; no se envió correo real mediante Resend.
- No se probaron servicios externos (Nominatim, Resend) ni Socket.IO contra un servidor desplegado.
- No se ejecutó auditoría de vulnerabilidades de dependencias; `pip-audit` no está instalado.
- No se encontró configuración de CI en `.github/workflows/` para ejecutar estas comprobaciones automáticamente.

Estas limitaciones indican alcance no cubierto por la ejecución; no implican por sí solas que esas funciones estén fallando.
