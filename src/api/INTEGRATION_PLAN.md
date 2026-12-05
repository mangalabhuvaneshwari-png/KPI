# Frontend-to-Backend Integration Plan (Phase 2B)

1. **Preserve Existing `localStorage` Until Cutover:** Existing `DashboardContext` and `AuthContext` remain active in Phase 2A so zero features break.
2. **Cookie-Based Authentication:** Replace `AuthContext` mock login with `apiClient.auth.login(email, password)` and `apiClient.auth.me()` on app bootstrap (`credentials: 'include'` sends the `HttpOnly` cookie; no tokens in `localStorage`).
3. **One-Time Data Migration:** On first authenticated admin login, optionally offer an import of any custom `pulsekpi_state_v1` projects/tasks via `POST /api/projects` and `POST /api/tasks` before clearing legacy `localStorage` keys.
4. **Role-Driven UI Guards:** Read `user.permissions` from `/api/auth/me` to disable/hide restricted actions in the UI while relying on backend `PermissionsGuard` for enforcement.
