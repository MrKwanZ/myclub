import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { api } from "../api";
import { CsvImportModal } from "../components/CsvImportModal";
import { useSession } from "../session";

jest.mock("../session", () => ({
  useSession: jest.fn(),
}));

describe("CsvImportModal", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useSession as jest.Mock).mockReturnValue({
      ready: true,
      token: "tok_mgr",
      clubId: "c1",
      role: "manager",
      isManager: true,
      isAdmin: false,
    });
  });

  it("previews roster CSV and handles duplicate player confirmation dialog", async () => {
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ uri: "file:///tmp/roster.csv", name: "roster.csv", mimeType: "text/csv" }],
    });
    (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue(
      "Name,Position,Shirt Number\nJordan Lee,Forward,10\nAlex Kim,Midfielder,8",
    );

    const importSpy = jest
      .spyOn(api, "importClubData")
      .mockResolvedValueOnce({
        duplicatePlayers: [{ id: "p-dup", name: "Jordan Lee", shirtNumber: 10 }],
      })
      .mockResolvedValueOnce({
        imported: { players: 2, transactions: 0, events: 0, inventory: 0 },
      });

    const onImported = jest.fn();
    const onClose = jest.fn();

    await render(
      <CsvImportModal visible kind="roster" onClose={onClose} onImported={onImported} />,
    );

    await fireEvent.press(screen.getByLabelText("Choose CSV file"));
    await waitFor(() => expect(screen.getByText(/Preview: 2 row\(s\)/)).toBeTruthy());

    await fireEvent.press(screen.getByText("Import"));
    await waitFor(() => expect(screen.getByText("Update existing players?")).toBeTruthy());
    expect(screen.getByText(/Jordan Lee \(#10\)/)).toBeTruthy();

    await fireEvent.press(screen.getByText("Yes, update"));
    await waitFor(() =>
      expect(importSpy).toHaveBeenNthCalledWith(
        2,
        "tok_mgr",
        "c1",
        expect.objectContaining({ confirmedPlayerIds: ["p-dup"] }),
      ),
    );
    expect(onImported).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("previews inventory CSV and imports after confirmation", async () => {
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ uri: "file:///tmp/inventory.csv", name: "inventory.csv", mimeType: "text/csv" }],
    });
    (FileSystem.readAsStringAsync as jest.Mock).mockResolvedValue(
      "Item,Type,Quantity,Notes\nMatch Balls,Ball,12,Size 5",
    );

    const importSpy = jest.spyOn(api, "importClubData").mockResolvedValueOnce({
      imported: { players: 0, transactions: 0, events: 0, inventory: 1 },
    });

    const onImported = jest.fn();
    const onClose = jest.fn();

    await render(
      <CsvImportModal visible kind="inventory" onClose={onClose} onImported={onImported} />,
    );

    expect(screen.getByText("Import Inventory CSV")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Choose CSV file"));
    await waitFor(() => expect(screen.getByText(/Preview: 1 row\(s\)/)).toBeTruthy());
    expect(screen.getByText("Match Balls")).toBeTruthy();

    await fireEvent.press(screen.getByText("Import"));
    await waitFor(() =>
      expect(importSpy).toHaveBeenCalledWith(
        "tok_mgr",
        "c1",
        expect.objectContaining({
          inventory: [{ item: "Match Balls", type: "Ball", quantity: 12, notes: "Size 5" }],
        }),
      ),
    );
    expect(onImported).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
