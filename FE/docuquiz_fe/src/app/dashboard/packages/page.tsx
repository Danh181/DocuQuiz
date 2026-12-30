"use client";

import * as React from "react";
import { Coins, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { cn, formatVnd } from "@/lib/utils";
import { adminService } from "@/services";
import type { CreditPackageResponse } from "@/types/api";

type ActiveFilter = "ALL" | "ACTIVE" | "INACTIVE";

export default function AdminPackagesPage() {
  const [packages, setPackages] = React.useState<CreditPackageResponse[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [filter, setFilter] = React.useState<ActiveFilter>("ALL");

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CreditPackageResponse | null>(
    null
  );
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [creditsInput, setCreditsInput] = React.useState("10");
  const [amountInput, setAmountInput] = React.useState("39000");
  const [orderInput, setOrderInput] = React.useState("1");
  const [description, setDescription] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  // Soft delete modal
  const [deletingPkg, setDeletingPkg] =
    React.useState<CreditPackageResponse | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const fetchPackages = React.useCallback(
    async (targetFilter: ActiveFilter, isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        const isActiveParam =
          targetFilter === "ALL" ? undefined : targetFilter === "ACTIVE";
        const res = await adminService.getAllPackages(isActiveParam);
        setPackages(res.data);
      } catch (err) {
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Không thể tải danh sách gói Credit."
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
    const isActiveParam = filter === "ALL" ? undefined : filter === "ACTIVE";
    adminService
      .getAllPackages(isActiveParam)
      .then((res) => {
        if (active) setPackages(res.data);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Không thể tải danh sách gói Credit."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filter]);

  const openModal = (pkg?: CreditPackageResponse) => {
    if (pkg) {
      setEditing(pkg);
      setCode(pkg.code);
      setName(pkg.name);
      setCreditsInput(String(pkg.credits));
      setAmountInput(String(pkg.amountVnd));
      setOrderInput(String(pkg.displayOrder));
      setDescription(pkg.description ?? "");
      setIsActive(pkg.isActive);
    } else {
      setEditing(null);
      setCode("");
      setName("");
      setCreditsInput("");
      setAmountInput("");
      setOrderInput(String(packages.length + 1));
      setDescription("");
      setIsActive(true);
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const credits = Number.parseInt(creditsInput, 10);
    const amountVnd = Number.parseInt(amountInput, 10);
    const displayOrder = Number.parseInt(orderInput || "0", 10);

    if (!Number.isFinite(credits) || credits < 1) {
      toast.error("Số Credit phải lớn hơn hoặc bằng 1.");
      return;
    }
    if (!Number.isFinite(amountVnd) || amountVnd < 1000) {
      toast.error("Giá bán tối thiểu là 1.000 đ.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        credits,
        amountVnd,
        description: description.trim() || null,
        isActive,
        displayOrder: Number.isFinite(displayOrder) ? displayOrder : 0,
      };
      if (editing) {
        await adminService.updatePackage(editing.id, payload);
        toast.success("Đã cập nhật gói Credit.");
      } else {
        await adminService.createPackage(payload);
        toast.success("Đã tạo gói Credit mới.");
      }
      setModalOpen(false);
      await fetchPackages(filter);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể lưu gói Credit."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (pkg: CreditPackageResponse) => {
    try {
      await adminService.updatePackageStatus(pkg.id, !pkg.isActive);
      toast.success(
        pkg.isActive
          ? `Đã tắt gói ${pkg.name}.`
          : `Đã kích hoạt gói ${pkg.name}.`
      );
      await fetchPackages(filter);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Không thể đổi trạng thái gói."
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingPkg) return;
    setDeleting(true);
    try {
      await adminService.softDeletePackage(deletingPkg.id);
      toast.success(`Đã xóa gói ${deletingPkg.name}.`);
      setDeletingPkg(null);
      await fetchPackages(filter);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Không thể xóa gói Credit."
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card/90 p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Coins className="h-5 w-5 text-primary" aria-hidden="true" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Quản lý gói Credit
            </h1>
            <Badge variant="secondary" className="font-mono tabular-nums">
              {packages.length} gói
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Cấu hình giá bán VND, số lượt AI vĩnh viễn, thứ tự hiển thị và trạng
            thái mở bán.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fetchPackages(filter, true)}
            disabled={refreshing}
          >
            <RefreshCw
              className={cn("h-4 w-4", refreshing && "animate-spin")}
              aria-hidden="true"
            />
            Làm mới
          </Button>
          <Button type="button" size="sm" onClick={() => openModal()}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Thêm gói mới
          </Button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: "ALL", label: "Tất cả gói" },
            { key: "ACTIVE", label: "Đang mở bán" },
            { key: "INACTIVE", label: "Đã tắt" },
          ] as { key: ActiveFilter; label: string }[]
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilter(item.key)}
            className={cn(
              "cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors",
              filter === item.key
                ? "border-primary bg-primary/10 text-primary font-semibold"
                : "border-border bg-card text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Packages Grid */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-52 rounded-2xl" />
          ))}
        </div>
      ) : packages.length === 0 ? (
        <Card className="border-border/80 bg-card/95">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Chưa có gói Credit nào trong bộ lọc này.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {packages.map((pkg) => {
            const perCredit = Math.round(
              pkg.amountVnd / Math.max(pkg.credits, 1)
            );
            return (
              <Card
                key={pkg.id}
                className={cn(
                  "flex flex-col border-border/80 bg-card/95 transition-all",
                  !pkg.isActive && "opacity-75"
                )}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="font-mono text-xs">
                          {pkg.code}
                        </Badge>
                        <Badge
                          variant={pkg.isActive ? "success" : "secondary"}
                        >
                          {pkg.isActive ? "Đang bật" : "Đang tắt"}
                        </Badge>
                      </div>
                      <CardTitle className="pt-1 text-lg">{pkg.name}</CardTitle>
                    </div>
                    <Switch
                      checked={pkg.isActive}
                      onCheckedChange={() => handleToggleActive(pkg)}
                      aria-label={`Bật hoặc tắt gói ${pkg.name}`}
                    />
                  </div>
                  {pkg.description && (
                    <CardDescription className="line-clamp-2 pt-1">
                      {pkg.description}
                    </CardDescription>
                  )}
                </CardHeader>

                <CardContent className="mt-auto space-y-4">
                  <div className="rounded-xl border border-border/70 bg-secondary/40 p-3.5">
                    <div className="flex items-baseline justify-between">
                      <span className="font-mono text-2xl font-bold text-foreground tabular-nums">
                        {formatVnd(pkg.amountVnd)}
                      </span>
                      <span className="font-mono text-sm font-semibold text-primary tabular-nums">
                        +{pkg.credits} Credit
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
                      <span>~{formatVnd(perCredit)} / lượt AI</span>
                      <span className="font-mono">
                        Thứ tự: #{pkg.displayOrder}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openModal(pkg)}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Chỉnh sửa
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 text-destructive hover:bg-destructive-surface hover:text-destructive"
                      onClick={() => setDeletingPkg(pkg)}
                      aria-label={`Xóa gói ${pkg.name}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Package Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Chỉnh sửa gói Credit" : "Tạo gói Credit mới"}
            </DialogTitle>
            <DialogDescription>
              Thiết lập mã gói, số lượt AI cộng thêm và giá thanh toán VNPay.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="pkg-code">Mã gói (duy nhất)</Label>
                <Input
                  id="pkg-code"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="PRO_30"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pkg-order">Thứ tự hiển thị</Label>
                <Input
                  id="pkg-order"
                  type="text"
                  inputMode="numeric"
                  value={orderInput}
                  onChange={(e) =>
                    setOrderInput(e.target.value.replace(/\D/g, ""))
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="pkg-name">Tên gói hiển thị</Label>
              <Input
                id="pkg-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Gói Ôn Thi Chuyên Sâu"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="pkg-credits">Số Credit cộng thêm</Label>
                <Input
                  id="pkg-credits"
                  type="text"
                  inputMode="numeric"
                  required
                  value={creditsInput}
                  onChange={(e) =>
                    setCreditsInput(e.target.value.replace(/\D/g, ""))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pkg-amount">Giá bán (VND)</Label>
                <Input
                  id="pkg-amount"
                  type="text"
                  inputMode="numeric"
                  required
                  value={amountInput}
                  onChange={(e) =>
                    setAmountInput(e.target.value.replace(/\D/g, ""))
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="pkg-desc">Mô tả ngắn</Label>
              <Textarea
                id="pkg-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Phù hợp cho sinh viên ôn thi cuối kỳ..."
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border bg-secondary/40 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Mở bán công khai
                </p>
                <p className="text-xs text-muted-foreground">
                  Hiển thị gói này trên trang Nạp Credit cho người dùng
                </p>
              </div>
              <Switch checked={isActive} onCheckedChange={setIsActive} />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={saving}>
                {saving
                  ? "Đang lưu..."
                  : editing
                    ? "Cập nhật gói"
                    : "Tạo gói mới"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Package Confirm Modal */}
      <Dialog
        open={Boolean(deletingPkg)}
        onOpenChange={(open) => !open && setDeletingPkg(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận xóa gói Credit</DialogTitle>
            <DialogDescription>
              Gói{" "}
              <span className="font-semibold text-foreground">
                {deletingPkg?.name} ({deletingPkg?.code})
              </span>{" "}
              sẽ bị ẩn khỏi hệ thống. Các đơn hàng lịch sử vẫn được giữ nguyên.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingPkg(null)}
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
