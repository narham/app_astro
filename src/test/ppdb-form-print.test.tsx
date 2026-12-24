import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PpdbFormPrint, type PpdbPrintRecord } from "@/components/ppdb-form-print";

const { html2canvasMock, pdfMock } = vi.hoisted(() => ({
  html2canvasMock: vi.fn(),
  pdfMock: {
    addPage: vi.fn(),
    addImage: vi.fn(),
    output: vi.fn(),
  },
}));

vi.mock("html2canvas-pro", () => ({ default: html2canvasMock }));
vi.mock("jspdf", () => ({
  jsPDF: vi.fn(function () {
    return pdfMock;
  }),
}));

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
  nickname: "Ayna",
  school_address: "Jalan Sekolah No. 1",
  school_grade: "Kelas 3",
  height_cm: 125,
  weight_kg: 28,
  blood_type: "O",
  medical_history: "Tidak ada alergi",
  parent_occupation: "Wiraswasta",
  hasBirthDocument: true,
  age_group: "U-11",
};

const settings = {
  name: "SSB Astro M.E Makassar",
  address: "Makassar",
  phone: "0411-000000",
  email: "info@example.com",
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.clearAllMocks();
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
    expect(screen.getByText("Ayna")).toBeInTheDocument();
    expect(screen.getByText("Jalan Sekolah No. 1")).toBeInTheDocument();
    expect(screen.getByText("125 cm")).toBeInTheDocument();
    expect(screen.getByText("28 kg")).toBeInTheDocument();
    expect(screen.getByText("O")).toBeInTheDocument();
    expect(screen.getByText("Tidak ada alergi")).toBeInTheDocument();
    expect(screen.getByText("Wiraswasta")).toBeInTheDocument();
    expect(screen.getByText(/\[x\]\s*Fotokopi akta kelahiran \(1 lembar\)/)).toBeInTheDocument();
    expect(screen.getByText(/\[x\]\s*Fotokopi KK \(1 lembar\)/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Unduh PDF" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cetak / Simpan PDF" }));
    expect(print).toHaveBeenCalledOnce();
  });

  it("creates the download from the same rendered form sheet", async () => {
    const sourceCanvas = document.createElement("canvas");
    Object.defineProperties(sourceCanvas, {
      width: { configurable: true, value: 1200 },
      height: { configurable: true, value: 1400 },
    });
    html2canvasMock.mockResolvedValue(sourceCanvas);
    pdfMock.output.mockReturnValue(new Blob(["pdf"], { type: "application/pdf" }));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      "data:image/png;base64,c2FtcGxl",
    );
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn(() => "blob:form-pdf"),
      revokeObjectURL: vi.fn(),
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(<PpdbFormPrint record={record} settings={settings} />);
    fireEvent.click(screen.getByRole("button", { name: "Cetak / Unduh Formulir SSB" }));
    fireEvent.click(await screen.findByRole("button", { name: "Unduh PDF" }));

    await waitFor(() => expect(html2canvasMock).toHaveBeenCalledOnce());
    const renderedSheet = html2canvasMock.mock.calls[0]?.[0] as HTMLElement;
    expect(renderedSheet.classList.contains("ppdb-print-root")).toBe(true);
    expect(renderedSheet.textContent).toContain("Formulir Resmi");
    expect(renderedSheet.textContent).toContain("Kelompok umur:");
    expect(html2canvasMock.mock.calls[0]?.[1]).toMatchObject({ scale: 2, useCORS: true });
    expect(pdfMock.addImage).toHaveBeenCalledOnce();
    expect(pdfMock.output).toHaveBeenCalledWith("blob");
    expect(click).toHaveBeenCalledOnce();
    expect(
      await screen.findByText("PDF disiapkan. Periksa folder unduhan browser."),
    ).toBeInTheDocument();
  });
});
