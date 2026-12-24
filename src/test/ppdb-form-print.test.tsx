import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PpdbFormPrint, type PpdbPrintRecord } from "@/components/ppdb-form-print";

const record: PpdbPrintRecord = {
  reg_code: "PPDB-2026-ABC123",
  created_at: "2026-12-24T09:00:00.000Z",
  child_name: "Pemain Contoh",
  birth_date: "2015-05-10",
  birth_place: "Makassar",
  gender: "L",
  position: "Gelandang",
  school: "SD Contoh",
  address: "Alamat pribadi pemain",
  parent_name: "Orang Tua Contoh",
  parent_phone: "081234567890",
  parent_email: "orangtua@example.com",
  payment_method: "langsung",
  registration_fee: 150000,
  payment_status: "belum",
  status: "baru",
  hasBirthDocument: true,
};

const settings = {
  name: "SSB Astro M.E Makassar",
  address: "Makassar",
  phone: "0411-000000",
  email: "info@example.com",
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("PpdbFormPrint", () => {
  it("keeps private biodata out of the public status receipt", () => {
    render(
      <PpdbFormPrint
        record={record}
        settings={settings}
        mode="ringkas"
        triggerLabel="Cetak bukti"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Cetak bukti" }));

    expect(screen.getByText("Pemain Contoh")).toBeInTheDocument();
    expect(screen.getByText("PPDB-2026-ABC123")).toBeInTheDocument();
    expect(screen.queryByText("Alamat pribadi pemain")).not.toBeInTheDocument();
    expect(screen.queryByText("081234567890")).not.toBeInTheDocument();
    expect(screen.queryByText("orangtua@example.com")).not.toBeInTheDocument();
  });

  it("includes complete biodata and invokes the browser print dialog", () => {
    const print = vi.fn();
    Object.defineProperty(window, "print", { configurable: true, value: print });
    render(<PpdbFormPrint record={record} settings={settings} />);

    fireEvent.click(screen.getByRole("button", { name: "Cetak / Unduh Formulir SSB" }));

    expect(screen.getByText("Alamat pribadi pemain")).toBeInTheDocument();
    expect(screen.getByText("Alamat sekolah")).toBeInTheDocument();
    expect(screen.getByText("Golongan darah")).toBeInTheDocument();
    expect(screen.getByText(/\[x\]\s*Fotokopi akta kelahiran \(1 lembar\)/)).toBeInTheDocument();
    expect(screen.getByText(/\[x\]\s*Fotokopi KK \(1 lembar\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cetak / Simpan PDF" }));
    expect(print).toHaveBeenCalledOnce();
  });
});
