"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/layout/AdminShell";
import { Badge, Card, ConfirmDialog, DataState } from "@/components/ui/Primitives";
import { useAuth } from "@/lib/auth-context";
import { adminApi, type UserAdminOut } from "@/modules/admin/api";
import { formatUtcDate } from "@/lib/format";

interface PendingUserAction {
  user: UserAdminOut;
  type: "role" | "active" | "delete";
}

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserAdminOut[]>([]);
  const [pendingAction, setPendingAction] = useState<PendingUserAction | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await adminApi.users(50, 0);
      setUsers(page.items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const confirmAction = async () => {
    if (!pendingAction) return;
    const { user, type } = pendingAction;
    if (type === "role") {
      await adminApi.updateUser(user.id, { role: user.role === "admin" ? "user" : "admin" });
    } else if (type === "active") {
      await adminApi.updateUser(user.id, { is_active: !user.is_active });
    } else {
      await adminApi.deleteUser(user.id);
    }
    setPendingAction(null);
    await load();
  };

  return (
    <AdminShell title="User Administration" subtitle="Role updates, suspension, MFA reset, and session revocation">
      <Card title="Registered Accounts">
        {loading ? (
          <DataState state="loading" title="Loading users…" />
        ) : users.length === 0 ? (
          <DataState state="empty" title="No users found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Last Login</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {users.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  return (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-3 font-medium">
                        {u.email} {isSelf && <Badge tone="info">You</Badge>}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={u.role === "admin" ? "info" : "neutral"}>{u.role}</Badge>
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={u.is_active ? "success" : "danger"}>{u.is_active ? "Active" : "Suspended"}</Badge>
                      </td>
                      <td className="py-2.5 pr-3 text-[var(--text-muted)]">{formatUtcDate(u.last_login_at)}</td>
                      <td className="py-2.5">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={isSelf}
                            title={isSelf ? "Cannot change your own role" : undefined}
                            onClick={() => setPendingAction({ user: u, type: "role" })}
                            className="sp-btn-secondary px-2.5 py-1 text-xs disabled:opacity-40"
                          >
                            {u.role === "admin" ? "Make User" : "Make Admin"}
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            title={isSelf ? "Cannot suspend your own account" : undefined}
                            onClick={() => setPendingAction({ user: u, type: "active" })}
                            className="sp-btn-secondary px-2.5 py-1 text-xs disabled:opacity-40"
                          >
                            {u.is_active ? "Suspend" : "Activate"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void adminApi.revokeUserSessions(u.id).then(() => load())}
                            className="rounded border border-[var(--border-strong)] px-2 py-1 hover:bg-[var(--bg-hover)]"
                          >
                            Revoke Sessions
                          </button>
                          {u.mfa_enabled && (
                            <button
                              type="button"
                              onClick={() => void adminApi.resetUserMfa(u.id).then(() => load())}
                              className="rounded border border-[var(--danger)]/50 px-2 py-1 text-[var(--danger)]"
                            >
                              Reset MFA
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isSelf}
                            title={isSelf ? "Cannot delete your own account" : undefined}
                            onClick={() => setPendingAction({ user: u, type: "delete" })}
                            className="rounded border border-[var(--danger)]/50 px-2 py-1 text-[var(--danger)] hover:bg-[var(--danger-soft)] disabled:opacity-40"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={
          pendingAction?.type === "delete"
            ? `Delete ${pendingAction.user.email}?`
            : pendingAction?.type === "role"
              ? `Change role for ${pendingAction.user.email}?`
              : `${pendingAction?.user.is_active ? "Suspend" : "Activate"} ${pendingAction?.user.email}?`
        }
        description={
          pendingAction?.type === "delete"
            ? "This permanently deletes the user account, revokes all active sessions, and cannot be undone."
            : "Access changes are audited and revoke affected sessions."
        }
        confirmLabel={pendingAction?.type === "delete" ? "Delete User" : "Confirm Change"}
        danger={pendingAction?.type === "delete" || (pendingAction?.user.is_active && pendingAction?.type === "active")}
        onConfirm={() => void confirmAction()}
        onCancel={() => setPendingAction(null)}
      />
    </AdminShell>
  );
}
