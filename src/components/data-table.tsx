import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  RefreshCw,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type DataTableColumn<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number | null;
  className?: string;
};

export type DataTableFilter<T> = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  getValue?: (row: T) => string;
};

export type DataTableAction<T> = {
  label: string;
  onSelect: (row: T) => void;
  disabled?: boolean;
  destructive?: boolean;
  confirm?: { title: string; description: string; confirmLabel?: string };
};

type DataTableProps<T> = {
  rows: T[];
  rowKey: (row: T) => string;
  columns: Array<DataTableColumn<T>>;
  rowSearchText?: (row: T) => string;
  searchPlaceholder?: string;
  filters?: DataTableFilter<T>[];
  primaryActions?: (row: T) => DataTableAction<T>[];
  actions?: (row: T) => DataTableAction<T>[];
  mobileCard?: (row: T) => ReactNode;
  toolbar?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  loading?: boolean;
  loadError?: string;
  onRetry?: () => void;
};

export function DataTable<T>({
  rows,
  rowKey,
  columns,
  rowSearchText,
  searchPlaceholder = "Cari...",
  filters = [],
  primaryActions,
  actions,
  mobileCard,
  toolbar,
  emptyTitle = "Belum ada data",
  emptyDescription = "Data yang tersedia akan muncul di sini.",
  loading = false,
  loadError = "",
  onRetry,
}: DataTableProps<T>) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<{ id: string; direction: "asc" | "desc" } | null>(null);
  const [page, setPage] = useState(0);
  const [confirmation, setConfirmation] = useState<{ row: T; action: DataTableAction<T> } | null>(
    null,
  );

  const normalizedSearch = search.trim().toLocaleLowerCase("id-ID");
  const filteredRows = rows.filter((row) => {
    const matchesSearch =
      !normalizedSearch ||
      (rowSearchText?.(row) ?? "").toLocaleLowerCase("id-ID").includes(normalizedSearch);
    return (
      matchesSearch &&
      filters.every((filter) => {
        if (filter.value === "all") return true;
        const filterValue = filter.getValue?.(row) ?? (row as Record<string, unknown>)[filter.id];
        return Array.isArray(filterValue)
          ? filterValue.includes(filter.value)
          : String(filterValue ?? "") === filter.value;
      })
    );
  });
  const sortedRows = sort
    ? [...filteredRows].sort((first, second) => {
        const value = columns.find((column) => column.id === sort.id)?.sortValue;
        if (!value) return 0;
        const left = value(first);
        const right = value(second);
        const comparison =
          typeof left === "number" && typeof right === "number"
            ? left - right
            : String(left ?? "").localeCompare(String(right ?? ""), "id", { numeric: true });
        return sort.direction === "asc" ? comparison : -comparison;
      })
    : filteredRows;
  const pageCount = Math.max(1, Math.ceil(sortedRows.length / 10));
  const visibleRows = sortedRows.slice(page * 10, page * 10 + 10);
  const activeFiltersKey = filters.map((filter) => filter.value).join("|");

  useEffect(() => {
    setPage(0);
  }, [search, activeFiltersKey]);

  useEffect(() => {
    if (page >= pageCount) setPage(pageCount - 1);
  }, [page, pageCount]);

  function runAction(row: T, action: DataTableAction<T>) {
    if (action.confirm) setConfirmation({ row, action });
    else action.onSelect(row);
  }

  function renderActionControls(row: T, mobile = false) {
    const rowPrimaryActions = primaryActions?.(row) ?? [];
    const rowActions = actions?.(row) ?? [];
    return (
      <div
        className={
          mobile
            ? "flex flex-wrap items-center justify-end gap-2"
            : "flex items-center justify-end gap-2 whitespace-nowrap"
        }
      >
        {rowPrimaryActions.map((action) => (
          <Button
            key={action.label}
            size="sm"
            variant={action.destructive ? "destructive" : "default"}
            disabled={action.disabled}
            onClick={() => runAction(row, action)}
          >
            {action.label}
          </Button>
        ))}
        {rowActions.length ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Aksi lainnya">
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {rowActions.map((action) => (
                <DropdownMenuItem
                  key={action.label}
                  disabled={action.disabled ?? false}
                  className={action.destructive ? "text-destructive" : ""}
                  onSelect={() => runAction(row, action)}
                >
                  {action.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="pl-9"
            />
          </div>
          {filters.map((filter) => (
            <Select key={filter.id} value={filter.value} onValueChange={filter.onChange}>
              <SelectTrigger aria-label={filter.label} className="w-full sm:w-44">
                <SelectValue placeholder={filter.label} />
              </SelectTrigger>
              <SelectContent>
                {filter.options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ))}
        </div>
        {toolbar}
      </div>

      {loading ? (
        <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
          {rows.length ? "Memperbarui data..." : "Memuat data..."}
        </p>
      ) : null}
      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-destructive/30 bg-destructive/5 p-3 text-sm"
        >
          <p className="text-destructive">{loadError}</p>
          {onRetry ? (
            <Button type="button" size="sm" variant="outline" onClick={onRetry}>
              <RefreshCw className="size-4" />
              Coba lagi
            </Button>
          ) : null}
        </div>
      ) : null}

      {mobileCard ? (
        <div className="grid gap-3 sm:hidden">
          {visibleRows.map((row) => (
            <article key={rowKey(row)} className="rounded-sm border border-border bg-card p-3">
              {mobileCard(row)}
              {primaryActions || actions ? (
                <div className="mt-3 border-t pt-3">{renderActionControls(row, true)}</div>
              ) : null}
            </article>
          ))}
          {visibleRows.length === 0 ? (
            <div className="rounded-sm border border-dashed border-border p-6 text-center">
              <p className="font-medium">
                {loading
                  ? "Memuat data..."
                  : loadError
                    ? "Daftar belum tersedia"
                    : rows.length === 0
                      ? emptyTitle
                      : "Tidak ada hasil yang cocok"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {loading
                  ? "Mohon tunggu sebentar."
                  : loadError
                    ? "Coba lagi untuk memuat daftar."
                    : rows.length === 0
                      ? emptyDescription
                      : "Ubah kata pencarian atau saringan."}
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      <div
        className={`${mobileCard ? "hidden sm:block " : ""}overflow-hidden rounded-sm border border-border bg-card`}
      >
        <div className="overflow-x-auto">
          <Table className="min-w-max">
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                {columns.map((column) => (
                  <TableHead key={column.id} className={column.className}>
                    {column.sortValue ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 whitespace-nowrap hover:text-foreground"
                        onClick={() =>
                          setSort((current) => ({
                            id: column.id,
                            direction:
                              current?.id === column.id && current.direction === "asc"
                                ? "desc"
                                : "asc",
                          }))
                        }
                      >
                        {column.header}
                        {sort?.id === column.id ? (
                          sort.direction === "asc" ? (
                            <ArrowUp className="size-3.5" />
                          ) : (
                            <ArrowDown className="size-3.5" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3.5 opacity-50" />
                        )}
                      </button>
                    ) : (
                      column.header
                    )}
                  </TableHead>
                ))}
                {primaryActions || actions ? (
                  <TableHead className="text-right">Aksi</TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleRows.map((row) => {
                return (
                  <TableRow key={rowKey(row)}>
                    {columns.map((column) => (
                      <TableCell key={column.id} className={column.className}>
                        {column.cell(row)}
                      </TableCell>
                    ))}
                    {primaryActions || actions ? (
                      <TableCell>{renderActionControls(row)}</TableCell>
                    ) : null}
                  </TableRow>
                );
              })}
              {visibleRows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={columns.length + (primaryActions || actions ? 1 : 0)}
                    className="h-28 text-center"
                  >
                    <p className="font-medium">
                      {loading
                        ? "Memuat data..."
                        : loadError
                          ? "Daftar belum tersedia"
                          : rows.length === 0
                            ? emptyTitle
                            : "Tidak ada hasil yang cocok"}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {loading
                        ? "Mohon tunggu sebentar."
                        : loadError
                          ? "Coba lagi untuk memuat daftar."
                          : rows.length === 0
                            ? emptyDescription
                            : "Ubah kata pencarian atau saringan."}
                    </p>
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="flex flex-col gap-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>
          Menampilkan{" "}
          <span className="tabular-nums">
            {sortedRows.length ? page * 10 + 1 : 0}
            {sortedRows.length ? `-${Math.min((page + 1) * 10, sortedRows.length)}` : ""} dari{" "}
            {sortedRows.length}
          </span>{" "}
          hasil
        </p>
        <div className="flex items-center gap-2">
          <span>
            Halaman{" "}
            <span className="tabular-nums">
              {page + 1} dari {pageCount}
            </span>
          </span>
          <Button
            variant="outline"
            size="icon"
            aria-label="Halaman sebelumnya"
            disabled={page === 0}
            onClick={() => setPage((current) => current - 1)}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Halaman berikutnya"
            disabled={page >= pageCount - 1}
            onClick={() => setPage((current) => current + 1)}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
      <AlertDialog
        open={Boolean(confirmation)}
        onOpenChange={(open) => !open && setConfirmation(null)}
      >
        {confirmation ? (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{confirmation.action.confirm?.title}</AlertDialogTitle>
              <AlertDialogDescription>
                {confirmation.action.confirm?.description}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction
                className={
                  confirmation.action.destructive
                    ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    : undefined
                }
                onClick={() => {
                  confirmation.action.onSelect(confirmation.row);
                  setConfirmation(null);
                }}
              >
                {confirmation.action.confirm?.confirmLabel ?? "Konfirmasi"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        ) : null}
      </AlertDialog>
    </div>
  );
}
