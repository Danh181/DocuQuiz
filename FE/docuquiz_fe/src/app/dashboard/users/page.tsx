"use client";

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Unlock,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, type PagedResult } from "@/lib/api";
import { cn, formatDate, getUserStatusLabel } from "@/lib/utils";
import { adminService } from "@/services";
import type {
  AdminUserSummaryResponse,
  UserRole,
  UserStatus,
} from "@/types/api";

export default function AdminUsersPage() {
  const [data, setData] =
    React.useState<PagedResult<AdminUserSummaryResponse> | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);

  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState<string>("ALL");
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL");
  const [page, setPage] = React.useState(1);

  // Create user modal
  const [createOpen, setCreateOpen] = React.useState(false);
  const [newEmail, setNewEmail] = React.useState("");
  const [newDisplayName, setNewDisplayName] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [newRole, setNewRole] = React.useState<UserRole>("User");
  const [creating, setCreating] = React.useState(false);

  // Edit user modal
  const [editingUser, setEditingUser] =
    React.useState<AdminUserSummaryResponse | null>(null);
  const [editDisplayName, setEditDisplayName] = React.useState("");
  const [editRole, setEditRole] = React.useState<UserRole>("User");
  const [savingEdit, setSavingEdit] = React.useState(false);

  // Soft delete confirm modal
  const [deletingUser, setDeletingUser] =
    React.useState<AdminUserSummaryResponse | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const fetchUsers = React.useCallback(
    async (
      targetPage: number,
      targetSearch: string,
      targetRole: string,
      targetStatus: string,
      isManual = false
    ) => {
      if (isManual) setRefreshing(true);
      try {
        const res = await adminService.getUsers({
          search: targetSearch.trim() || undefined,
          role: targetRole === "ALL" ? undefined : (targetRole as UserRole),
          status:
            targetStatus === "ALL" ? undefined : (targetStatus as UserStatus),
          page: targetPage,
          pageSize: 15,
        });
        setData(res.data);
      } catch (err) {
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Không thể tải danh sách người dùng."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  React.useEffect(() => {
    let active = true;
    adminService
      .getUsers({
        search: search.trim() || undefined,
        role: roleFilter === "ALL" ? undefined : (roleFilter as UserRole),
        status:
          statusFilter === "ALL" ? undefined : (statusFilter as UserStatus),
        page,
        pageSize: 15,
      })
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Không thể tải danh sách người dùng."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, roleFilter, statusFilter, search]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await adminService.createUser({
        email: newEmail.trim(),
        displayName: newDisplayName.trim(),
        password: newPassword,
        role: newRole,
      });
      toast.success("Đã tạo tài khoản người dùng mới.");
      setCreateOpen(false);
      setNewEmail("");
      setNewDisplayName("");
      setNewPassword("");
      setNewRole("User");
      await fetchUsers(1, search, roleFilter, statusFilter);
      setPage(1);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể tạo tài khoản."
      );
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (u: AdminUserSummaryResponse) => {
    setEditingUser(u);
    setEditDisplayName(u.displayName);
    setEditRole(u.role);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingEdit(true);
    try {
      await adminService.updateUser(editingUser.id, {
        displayName: editDisplayName.trim(),
        role: editRole,
      });
      toast.success("Đã cập nhật thông tin người dùng.");
      setEditingUser(null);
      await fetchUsers(page, search, roleFilter, statusFilter);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Không thể cập nhật người dùng."
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleLock = async (u: AdminUserSummaryResponse) => {
    const nextStatus: UserStatus = u.status === "Active" ? "Locked" : "Active";
    try {
      await adminService.updateUserStatus(u.id, nextStatus);
      toast.success(
        nextStatus === "Locked"
          ? `Đã khóa tài khoản ${u.displayName}.`
          : `Đã mở khóa tài khoản ${u.displayName}.`
      );
      await fetchUsers(page, search, roleFilter, statusFilter);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể đổi trạng thái."
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingUser) return;
    setDeleting(true);
    try {
      await adminService.softDeleteUser(deletingUser.id);
      toast.success(`Đã xóa mềm tài khoản ${deletingUser.displayName}.`);
      setDeletingUser(null);
      await fetchUsers(page, search, roleFilter, statusFilter);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể xóa tài khoản."
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card/90 p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" aria-hidden="true" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Quản lý người dùng
            </h1>
            {data && (
              <Badge variant="secondary" className="font-mono tabular-nums">
                {data.totalCount} tài khoản
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Tìm kiếm, phân quyền, chỉnh sửa tên hiển thị, khóa/mở khóa hoặc xóa
            mềm tài khoản.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              fetchUsers(page, search, roleFilter, statusFilter, true)
            }
            disabled={refreshing}
          >
            <RefreshCw
              className={cn("h-4 w-4", refreshing && "animate-spin")}
              aria-hidden="true"
            />
            Làm mới
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tạo người dùng
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <Card className="border-border/80 bg-card/95">
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm theo email hoặc tên hiển thị..."
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Select
                aria-label="Lọc theo vai trò"
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setPage(1);
                }}
                className="w-[165px]"
              >
                <option value="ALL">Tất cả vai trò</option>
                <option value="User">Người dùng</option>
                <option value="Admin">Quản trị viên</option>
              </Select>

              <Select
                aria-label="Lọc theo trạng thái"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="w-[175px]"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="Active">Hoạt động</option>
                <option value="Locked">Đã khóa</option>
                <option value="Deleted">Đã xóa mềm</option>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Users Table */}
      <Card className="border-border/80 bg-card/95">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Danh sách tài khoản</CardTitle>
          <CardDescription>
            Hiển thị 15 tài khoản mỗi trang, sắp xếp theo mới nhất.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : !data || data.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Không tìm thấy người dùng nào phù hợp với bộ lọc hiện tại.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="py-2.5 pr-4 font-semibold">Người dùng</th>
                      <th className="py-2.5 pr-4 font-semibold">Vai trò</th>
                      <th className="py-2.5 pr-4 font-semibold">Trạng thái</th>
                      <th className="py-2.5 pr-4 font-semibold">Credit</th>
                      <th className="py-2.5 pr-4 font-semibold">
                        Bộ đề / Đơn paid
                      </th>
                      <th className="py-2.5 pr-4 font-semibold">Ngày tạo</th>
                      <th className="py-2.5 text-right font-semibold">
                        Thao tác
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {data.items.map((u) => (
                      <tr
                        key={u.id}
                        className="transition-colors hover:bg-secondary/40"
                      >
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-foreground">
                            {u.displayName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {u.email}
                          </p>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={u.role === "Admin" ? "ai" : "secondary"}
                          >
                            {u.role}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={
                              u.status === "Active"
                                ? "success"
                                : u.status === "Locked"
                                  ? "warning"
                                  : "destructive"
                            }
                          >
                            {getUserStatusLabel(u.status)}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4 font-mono font-semibold tabular-nums text-foreground">
                          {u.paidCredits}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs tabular-nums text-muted-foreground">
                          {u.deckCount} bộ đề · {u.paidOrderCount} đơn
                        </td>
                        <td className="py-3 pr-4 text-xs text-muted-foreground">
                          {formatDate(u.createdAt)}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {u.status !== "Deleted" && (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openEditModal(u)}
                                  aria-label={`Chỉnh sửa ${u.displayName}`}
                                >
                                  <Pencil
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  Sửa
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleToggleLock(u)}
                                >
                                  {u.status === "Active" ? (
                                    <>
                                      <Lock
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      Khóa
                                    </>
                                  ) : (
                                    <>
                                      <Unlock
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      Mở khóa
                                    </>
                                  )}
                                </Button>
                                <Button
                                  type="button"
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8 text-destructive hover:bg-destructive-surface hover:text-destructive"
                                  onClick={() => setDeletingUser(u)}
                                  aria-label={`Xóa mềm ${u.displayName}`}
                                >
                                  <Trash2
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {data.totalPages > 1 && (
                <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-4">
                  <p className="text-xs text-muted-foreground">
                    Trang{" "}
                    <span className="font-mono font-semibold text-foreground">
                      {data.page}
                    </span>{" "}
                    /{" "}
                    <span className="font-mono font-semibold text-foreground">
                      {data.totalPages}
                    </span>
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      Trước
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={page >= data.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Sau
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Create User Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-primary" aria-hidden="true" />
              Tạo tài khoản mới
            </DialogTitle>
            <DialogDescription>
              Tài khoản mới có thể đăng nhập ngay bằng email và mật khẩu này.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-new-email">Email</Label>
              <Input
                id="admin-new-email"
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="user@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-new-name">Tên hiển thị</Label>
              <Input
                id="admin-new-name"
                required
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                placeholder="Nguyễn Văn A"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-new-pass">Mật khẩu (tối thiểu 6 ký tự)</Label>
              <Input
                id="admin-new-pass"
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-new-role">Vai trò</Label>
              <Select
                id="admin-new-role"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
              >
                <option value="User">User (Người dùng)</option>
                <option value="Admin">Admin (Quản trị viên)</option>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? "Đang tạo..." : "Tạo tài khoản"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit User Modal */}
      <Dialog
        open={Boolean(editingUser)}
        onOpenChange={(open) => !open && setEditingUser(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chỉnh sửa người dùng</DialogTitle>
            <DialogDescription>{editingUser?.email}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-edit-name">Tên hiển thị</Label>
              <Input
                id="admin-edit-name"
                required
                value={editDisplayName}
                onChange={(e) => setEditDisplayName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-edit-role">Vai trò</Label>
              <Select
                id="admin-edit-role"
                value={editRole}
                onChange={(e) => setEditRole(e.target.value as UserRole)}
              >
                <option value="User">User (Người dùng)</option>
                <option value="Admin">Admin (Quản trị viên)</option>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingUser(null)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit ? "Đang lưu..." : "Lưu thay đổi"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Soft Delete Confirm Modal */}
      <Dialog
        open={Boolean(deletingUser)}
        onOpenChange={(open) => !open && setDeletingUser(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận xóa mềm tài khoản</DialogTitle>
            <DialogDescription>
              Tài khoản{" "}
              <span className="font-semibold text-foreground">
                {deletingUser?.displayName} ({deletingUser?.email})
              </span>{" "}
              sẽ bị chuyển sang trạng thái Đã xóa và không thể đăng nhập.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingUser(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={deleting}
            >
              {deleting ? "Đang xóa..." : "Xác nhận xóa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
