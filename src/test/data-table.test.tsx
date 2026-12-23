import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DataTable, type DataTableColumn } from "@/components/data-table";

type Row = { id: string; name: string };

const columns: DataTableColumn<Row>[] = [
  { id: "name", header: "Nama", cell: (row) => row.name },
];

describe("DataTable fetch states", () => {
  it("does not show the empty state while loading", () => {
    render(
      <DataTable
        rows={[]}
        rowKey={(row) => row.id}
        columns={columns}
        loading
        emptyTitle="Belum ada pemain"
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Memuat data...");
    expect(screen.queryByText("Belum ada pemain")).not.toBeInTheDocument();
  });

  it("shows a retry action when loading fails", () => {
    const onRetry = vi.fn();
    render(
      <DataTable
        rows={[]}
        rowKey={(row) => row.id}
        columns={columns}
        loadError="Data pemain gagal dimuat."
        onRetry={onRetry}
        emptyTitle="Belum ada pemain"
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Data pemain gagal dimuat.");
    expect(screen.queryByText("Belum ada pemain")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});